"""CSV parsing and numeric/spec-value interpretation for test logs."""

from __future__ import annotations

import csv
import io
import re

# Below this magnitude a numeric spec limit is treated as "no spec"
# (factory convention: 0 or near-0 limit means the limit is unused).
NO_SPEC_EPSILON = 8e-8

# Text sentinels meaning "no spec limit" (case-insensitive).
NO_SPEC_SENTINELS = {"", ".", "-", "n/a", "na", "none", "null", "nan", "999"}

_THOUSANDS_RE = re.compile(r"^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$")


def parse_csv(raw: bytes) -> list[list[str]]:
    """Decode and parse CSV bytes into a list of rows (lists of strings)."""
    for encoding in ("utf-8-sig", "latin-1"):
        try:
            text = raw.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    else:  # pragma: no cover - latin-1 never fails
        raise ValueError("Could not read the file. Please save it as a CSV file and try again.")
    reader = csv.reader(io.StringIO(text))
    rows = [row for row in reader]
    if not rows:
        raise ValueError("The file is empty. Please choose a CSV file that contains data.")
    return rows


def parse_number(value: str | None) -> float | None:
    """Convert a cell to a float, preserving the exact text value.

    Handles text-formatted numbers (padded spaces, scientific notation,
    thousands separators). Returns None when the cell is not a number.
    """
    if value is None:
        return None
    s = value.strip().strip('"').strip("'").strip()
    if not s:
        return None
    if _THOUSANDS_RE.match(s):
        s = s.replace(",", "")
    try:
        return float(s)
    except ValueError:
        return None


def parse_spec_limit(value: str | None) -> float | None:
    """Interpret a spec-row cell. Returns the limit, or None for "no spec".

    No spec: blank, N/A, ".", "999", non-numeric text, or a numeric value
    below NO_SPEC_EPSILON (covers 0-valued and placeholder limits).
    """
    if value is None:
        return None
    s = value.strip().strip('"').strip("'").strip()
    if s.lower() in NO_SPEC_SENTINELS:
        return None
    number = parse_number(s)
    if number is None:
        return None
    if number < NO_SPEC_EPSILON:
        return None
    if number == 999:
        return None
    return number


def detect_rows(rows: list[list[str]]) -> dict[str, int | None]:
    """Guess header / USL / LSL / data-start rows from row labels (0-based)."""
    usl_row = lsl_row = None
    scan = min(len(rows), 20)
    for i in range(scan):
        labels = {c.strip().lower() for c in rows[i][:4]}
        if usl_row is None and ("usl" in labels or "upper limit" in labels):
            usl_row = i
        if lsl_row is None and ("lsl" in labels or "lower limit" in labels):
            lsl_row = i
    spec_rows = [r for r in (usl_row, lsl_row) if r is not None]
    header_row = 0
    data_start_row = (max(spec_rows) + 1) if spec_rows else 1
    return {
        "header_row": header_row,
        "usl_row": usl_row,
        "lsl_row": lsl_row,
        "data_start_row": data_start_row,
    }


def cell(rows: list[list[str]], row: int, col: int) -> str:
    """Safe cell access: returns "" when the row is shorter than col."""
    r = rows[row]
    return r[col] if col < len(r) else ""
