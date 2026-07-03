from app.services.parsing import detect_rows, parse_csv, parse_number, parse_spec_limit


def test_parse_number_plain_and_text_formats():
    # Text-formatted numbers must convert to the exact same value.
    assert parse_number("0.0005324") == 0.0005324
    assert parse_number(" 0.0005324 ") == 0.0005324
    assert parse_number('"0.0005324"') == 0.0005324
    assert parse_number("5.324E-04") == 0.0005324
    assert parse_number("1,234.5") == 1234.5
    assert parse_number("-3.2") == -3.2


def test_parse_number_rejects_non_numeric():
    assert parse_number("PASS") is None
    assert parse_number("") is None
    assert parse_number(None) is None
    assert parse_number("1.2.3") is None


def test_spec_limit_sentinels_mean_no_spec():
    for raw in ("", "  ", "N/A", "n/a", ".", "999", "999.0", "NaN", "-"):
        assert parse_spec_limit(raw) is None, raw


def test_spec_limit_below_epsilon_means_no_spec():
    assert parse_spec_limit("0") is None
    assert parse_spec_limit("0.00000007") is None
    assert parse_spec_limit("0.00000008") == 8e-8
    assert parse_spec_limit("0.5") == 0.5


def test_parse_csv_handles_quoted_cells_and_bom():
    raw = '﻿name,"va,lue"\r\na,1\r\n'.encode("utf-8")
    rows = parse_csv(raw)
    assert rows == [["name", "va,lue"], ["a", "1"]]


def test_detect_rows_finds_labeled_spec_rows():
    rows = [
        ["SN", "FOM1", "FOM2"],
        ["USL", "10", "20"],
        ["LSL", "1", "2"],
        ["unit1", "5", "12"],
    ]
    detected = detect_rows(rows)
    assert detected == {"header_row": 0, "usl_row": 1, "lsl_row": 2, "data_start_row": 3}
