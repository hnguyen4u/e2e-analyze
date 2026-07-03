import math

import pytest

from app.services.capability import analyze_column, analyze_file, risk_bin_index

# Fixture: mean=5, overall std=sqrt(0.5), MRbar=0.75 -> within std=0.75/1.128
ROWS = [
    ["SN", "FOM_A"],
    ["USL", "8"],
    ["LSL", "2"],
    ["u1", "4"],
    ["u2", "5"],
    ["u3", "6"],
    ["u4", "5"],
    ["u5", "5"],
]


def _analyze(rows):
    return analyze_column(rows, col=1, name="FOM_A", usl_row=1, lsl_row=2, data_start_row=3)


def test_capability_hand_computed_values():
    r = _analyze(ROWS)
    assert r.n == 5
    assert r.mean == 5.0
    assert r.std_overall == pytest.approx(math.sqrt(0.5), abs=1e-6)
    assert r.std_within == pytest.approx(0.75 / 1.128, abs=1e-6)
    # Cpu = (8-5) / (3 * 0.75/1.128) = 3*1.128/2.25 = 1.504 exactly
    assert r.cpu == pytest.approx(1.504, abs=1e-6)
    assert r.cpl == pytest.approx(1.504, abs=1e-6)
    assert r.cpk == pytest.approx(1.504, abs=1e-6)
    assert r.ppk == pytest.approx(3 / (3 * math.sqrt(0.5)), abs=1e-6)
    assert r.effective_source == "Cpk"
    assert r.risk_level == "Good"


def test_one_sided_lsl_missing_uses_cpu():
    rows = [row.copy() for row in ROWS]
    rows[2][1] = "0"  # LSL below epsilon -> no lower spec
    r = _analyze(rows)
    assert r.lsl is None
    assert r.effective_source == "Cpu"
    assert r.effective_cpk == r.cpu
    assert r.cpk is None


def test_one_sided_usl_sentinel_uses_cpl():
    for sentinel in ("N/A", ".", "999"):
        rows = [row.copy() for row in ROWS]
        rows[1][1] = sentinel
        r = _analyze(rows)
        assert r.usl is None, sentinel
        assert r.effective_source == "Cpl"
        assert r.effective_cpk == r.cpl


def test_no_spec_column_reports_note():
    rows = [row.copy() for row in ROWS]
    rows[1][1] = "N/A"
    rows[2][1] = "."
    r = _analyze(rows)
    assert r.effective_cpk is None
    assert "No spec" in r.note


def test_text_formatted_values_convert_without_changing_result():
    rows = [row.copy() for row in ROWS]
    rows[3][1] = " 4 "
    rows[4][1] = "5.0E+00"
    r = _analyze(rows)
    assert r.n == 5
    assert r.mean == 5.0
    assert r.cpk == pytest.approx(1.504, abs=1e-6)
    assert r.values_converted_from_text == 2


def test_invalid_cells_are_skipped_and_counted():
    rows = [row.copy() for row in ROWS] + [["u6", "ERROR"]]
    r = _analyze(rows)
    assert r.n == 5
    assert r.invalid_count == 1


def test_zero_variation_reports_note():
    rows = ROWS[:3] + [["u", "5"], ["u", "5"], ["u", "5"]]
    r = _analyze(rows)
    assert r.effective_cpk is None
    assert "identical" in r.note


def test_risk_bins_boundaries():
    assert risk_bin_index(0.99) == 0
    assert risk_bin_index(1.0) == 1
    assert risk_bin_index(1.32) == 1
    assert risk_bin_index(1.33) == 2
    assert risk_bin_index(1.99) == 2
    assert risk_bin_index(2.0) == 3


def test_analyze_file_summary_and_fom_detection():
    rows = [
        ["SN", "Status", "FOM_A", "FOM_B", "FOM_C"],
        ["USL", "", "8", "1.4", "N/A"],
        ["LSL", "", "2", "0", "."],
        ["u1", "PASS", "4", "1.0", "3"],
        ["u2", "PASS", "5", "1.3", "3"],
        ["u3", "FAIL", "6", "1.0", "3"],
        ["u4", "PASS", "5", "1.3", "3"],
        ["u5", "PASS", "5", "1.0", "3"],
    ]
    out = analyze_file(rows, header_row=0, usl_row=1, lsl_row=2, data_start_row=3)
    names = [f["name"] for f in out["foms"]]
    # Status (text) excluded; SN (text) excluded; FOM_C kept (numeric data, no spec)
    assert names == ["FOM_A", "FOM_B", "FOM_C"]
    assert out["no_spec_pkeys"] == ["FOM_C"]
    total_binned = sum(row["quantity"] for row in out["summary"])
    assert total_binned == 2  # FOM_A and FOM_B
    assert out["summary"][2]["pkeys"] == ["FOM_A"]  # Good bin
    assert out["summary"][0]["pkeys"] == ["FOM_B"]  # Risk bin (Cpu ~ 0.35)
    fom_b = next(f for f in out["foms"] if f["name"] == "FOM_B")
    assert fom_b["effective_source"] == "Cpu"  # LSL=0 -> one-sided
