from app.services.comparison import (
    BOTH_NO_SPEC,
    DOWNSTREAM_ONLY_SPEC,
    DOWNSTREAM_TIGHTER,
    GUARDBAND,
    NO_GUARDBAND,
    UPSTREAM_ONLY_SPEC,
    classify_pair,
    compare_files,
    pair_names,
    similarity,
)


def test_similarity_is_case_insensitive():
    assert similarity("FOM_TX_Power", "fom_tx_power") == 1.0


def test_pair_names_exact_then_fuzzy_at_92_percent():
    up = ["TX_POWER_CH1", "RX_SENS_CH1", "FREQ_ERROR"]
    down = ["TX_POWER_CH1", "RX_SENS_CH1_DL", "TOTALLY_DIFFERENT"]
    pairs, up_un, down_un = pair_names(up, down)
    matched = {(up[i], down[j]) for i, j, _ in pairs}
    assert ("TX_POWER_CH1", "TX_POWER_CH1") in matched
    # RX_SENS_CH1 vs RX_SENS_CH1_DL: ratio 2*11/(11+14) = 0.88 -> below 92%
    assert len(pairs) == 1
    assert up_un == [1, 2] and down_un == [1, 2]


def test_pair_names_fuzzy_above_threshold():
    up = ["TX_POWER_CHAN1_AVG"]
    down = ["TX_POWER_CHAN1_AV"]  # ratio 2*17/(18+17) = 0.971
    pairs, _, _ = pair_names(up, down)
    assert len(pairs) == 1
    assert pairs[0][2] >= 0.92


def test_classify_no_spec_cases():
    assert classify_pair(None, None, None, None) == BOTH_NO_SPEC
    assert classify_pair(10.0, 1.0, None, None) == UPSTREAM_ONLY_SPEC
    assert classify_pair(None, None, 10.0, 1.0) == DOWNSTREAM_ONLY_SPEC


def test_classify_identical_specs_is_no_guardband():
    assert classify_pair(10.0, 1.0, 10.0, 1.0) == NO_GUARDBAND
    assert classify_pair(10.0, None, 10.0, None) == NO_GUARDBAND


def test_classify_guardband_upstream_tighter():
    # Upstream narrower on both sides
    assert classify_pair(9.0, 2.0, 10.0, 1.0) == GUARDBAND
    # Same USL, upstream LSL higher (tighter): downstream looser below
    assert classify_pair(10.0, 2.0, 10.0, 1.0) == GUARDBAND
    # Upstream has USL only and tighter; downstream USL looser
    assert classify_pair(9.0, None, 10.0, None) == GUARDBAND


def test_classify_downstream_tighter_is_risk():
    # Same USL, upstream LSL below downstream LSL: upstream passes units
    # that downstream rejects (user's example case).
    assert classify_pair(10.0, 1.0, 10.0, 2.0) == DOWNSTREAM_TIGHTER
    # Downstream adds a limit upstream does not test
    assert classify_pair(10.0, None, 10.0, 1.0) == DOWNSTREAM_TIGHTER
    # Mixed: tighter on one side, looser on the other -> still risk
    assert classify_pair(9.0, 1.0, 10.0, 2.0) == DOWNSTREAM_TIGHTER


def test_compare_files_end_to_end():
    up_rows = [
        ["SN", "FOM_A", "FOM_B", "FOM_C_MAIN", "FOM_D"],
        ["USL", "10", "N/A", "5", "8"],
        ["LSL", "1", ".", "2", "3"],
        ["u1", "5", "1", "3", "4"],
        ["u2", "6", "2", "4", "5"],
    ]
    down_rows = [
        ["SN", "FOM_A", "FOM_B", "FOM_C_MAIN2", "FOM_D"],
        ["USL", "10", "999", "5", "8"],
        ["LSL", "1", "", "2.5", "2"],
        ["d1", "5", "1", "3", "4"],
        ["d2", "6", "2", "4", "5"],
    ]
    cfg = {"header_row": 0, "usl_row": 1, "lsl_row": 2, "data_start_row": 3}
    out = compare_files(up_rows, cfg, down_rows, cfg)
    # FOM_C_MAIN ~ FOM_C_MAIN2 fuzzy matches (ratio 20/21 = 0.952 >= 0.92)
    assert out["paired_count"] == 4
    by_cat = {p["upstream_name"]: p["category"] for p in out["pairs"]}
    assert by_cat["FOM_A"] == NO_GUARDBAND
    assert by_cat["FOM_B"] == BOTH_NO_SPEC
    assert by_cat["FOM_C_MAIN"] == DOWNSTREAM_TIGHTER  # down LSL 2.5 > up LSL 2
    assert by_cat["FOM_D"] == GUARDBAND  # down LSL 2 < up LSL 3
    metrics = {row["metric"]: row["count"] for row in out["summary"]}
    assert metrics["Upstream FOMs without spec"] == 1
    assert metrics["Downstream FOMs without spec"] == 1
