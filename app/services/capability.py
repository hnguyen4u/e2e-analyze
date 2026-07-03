"""Process capability (Cpk / Ppk) calculation per FOM column."""

from __future__ import annotations

import math
import re
import statistics
from dataclasses import dataclass, field

from app.services.parsing import cell, parse_number, parse_spec_limit

# d2 constant for subgroup size 2 (moving range of individuals).
D2 = 1.128

# A cell already stored as a plain decimal number, e.g. "5", "-1.33", ".5".
_PLAIN_DECIMAL_RE = re.compile(r"^[+-]?(\d+(\.\d+)?|\.\d+)$")

RISK_BINS = [
    {
        "range": "Cpk < 1.00",
        "risk_level": "Risk",
        "action": "Not capable. Stop and investigate this test before continuing production.",
    },
    {
        "range": "1.00 ≤ Cpk < 1.33",
        "risk_level": "Medium",
        "action": "Marginal. Improve the process and watch these tests closely.",
    },
    {
        "range": "1.33 ≤ Cpk < 2.00",
        "risk_level": "Good",
        "action": "Capable. Keep monitoring as usual.",
    },
    {
        "range": "Cpk ≥ 2.00",
        "risk_level": "Excellent",
        "action": "Very capable. No action needed.",
    },
]


@dataclass
class FomResult:
    name: str
    column: int
    usl: float | None
    lsl: float | None
    n: int
    invalid_count: int
    mean: float | None = None
    std_overall: float | None = None
    std_within: float | None = None
    cpu: float | None = None
    cpl: float | None = None
    cpk: float | None = None
    ppu: float | None = None
    ppl: float | None = None
    ppk: float | None = None
    effective_cpk: float | None = None
    effective_source: str | None = None  # "Cpk" | "Cpu" | "Cpl"
    risk_level: str | None = None
    note: str | None = None
    values_converted_from_text: int = 0
    bin_index: int | None = field(default=None)


def _round(v: float | None) -> float | None:
    if v is None or not math.isfinite(v):
        return None
    return round(v, 6)


def _indices(
    mean: float, sigma: float, usl: float | None, lsl: float | None
) -> tuple[float | None, float | None, float | None]:
    """(upper, lower, combined) capability indices for one sigma estimate."""
    if sigma <= 0:
        return None, None, None
    upper = (usl - mean) / (3 * sigma) if usl is not None else None
    lower = (mean - lsl) / (3 * sigma) if lsl is not None else None
    both = [v for v in (upper, lower) if v is not None]
    combined = min(both) if len(both) == 2 else None
    return upper, lower, combined


def risk_bin_index(effective_cpk: float) -> int:
    if effective_cpk < 1.0:
        return 0
    if effective_cpk < 1.33:
        return 1
    if effective_cpk < 2.0:
        return 2
    return 3


def analyze_column(
    rows: list[list[str]],
    col: int,
    name: str,
    usl_row: int | None,
    lsl_row: int | None,
    data_start_row: int,
) -> FomResult:
    usl = parse_spec_limit(cell(rows, usl_row, col)) if usl_row is not None else None
    lsl = parse_spec_limit(cell(rows, lsl_row, col)) if lsl_row is not None else None

    values: list[float] = []
    invalid = 0
    converted = 0
    for r in range(data_start_row, len(rows)):
        original = cell(rows, r, col)
        raw = original.strip()
        if not raw:
            continue
        v = parse_number(raw)
        if v is None:
            invalid += 1
            continue
        # A cell with padding/quotes/scientific notation/thousand separators
        # was stored as text; it converts to the same value but we surface a count.
        if not _PLAIN_DECIMAL_RE.match(original):
            converted += 1
        values.append(v)

    result = FomResult(
        name=name,
        column=col,
        usl=usl,
        lsl=lsl,
        n=len(values),
        invalid_count=invalid,
        values_converted_from_text=converted,
    )

    if usl is None and lsl is None:
        result.note = "No spec (USL and LSL both missing)"
        return result
    if len(values) < 2:
        result.note = "Not enough numeric data (needs at least 2 values)"
        return result

    mean = statistics.fmean(values)
    std_overall = statistics.stdev(values)
    moving_ranges = [abs(values[i] - values[i - 1]) for i in range(1, len(values))]
    std_within = (sum(moving_ranges) / len(moving_ranges)) / D2

    result.mean = _round(mean)
    result.std_overall = _round(std_overall)
    result.std_within = _round(std_within)

    cpu, cpl, cpk = _indices(mean, std_within, usl, lsl)
    ppu, ppl, ppk = _indices(mean, std_overall, usl, lsl)
    result.cpu, result.cpl, result.cpk = _round(cpu), _round(cpl), _round(cpk)
    result.ppu, result.ppl, result.ppk = _round(ppu), _round(ppl), _round(ppk)

    if std_within <= 0:
        result.note = "All values are identical, so capability cannot be calculated"
        return result

    # Effective index used for binning: one-sided spec falls back to Cpu/Cpl.
    if lsl is None:
        result.effective_cpk, result.effective_source = result.cpu, "Cpu"
    elif usl is None:
        result.effective_cpk, result.effective_source = result.cpl, "Cpl"
    else:
        result.effective_cpk, result.effective_source = result.cpk, "Cpk"

    if result.effective_cpk is not None:
        idx = risk_bin_index(result.effective_cpk)
        result.bin_index = idx
        result.risk_level = RISK_BINS[idx]["risk_level"]
    return result


def fom_columns(
    rows: list[list[str]],
    header_row: int,
    usl_row: int | None,
    lsl_row: int | None,
    data_start_row: int,
) -> list[tuple[int, str]]:
    """Columns that are FOMs: non-empty header AND (has a spec limit or
    mostly-numeric data in the first sampled data rows)."""
    n_cols = max(len(r) for r in rows)
    header = rows[header_row]
    out: list[tuple[int, str]] = []
    sample_end = min(len(rows), data_start_row + 200)
    for col in range(n_cols):
        name = (header[col] if col < len(header) else "").strip()
        if not name:
            continue
        has_spec = (
            usl_row is not None
            and parse_spec_limit(cell(rows, usl_row, col)) is not None
        ) or (
            lsl_row is not None
            and parse_spec_limit(cell(rows, lsl_row, col)) is not None
        )
        if has_spec:
            out.append((col, name))
            continue
        numeric = total = 0
        for r in range(data_start_row, sample_end):
            raw = cell(rows, r, col).strip()
            if not raw:
                continue
            total += 1
            if parse_number(raw) is not None:
                numeric += 1
        if total > 0 and numeric / total >= 0.5:
            out.append((col, name))
    return out


def analyze_file(
    rows: list[list[str]],
    header_row: int,
    usl_row: int | None,
    lsl_row: int | None,
    data_start_row: int,
) -> dict:
    columns = fom_columns(rows, header_row, usl_row, lsl_row, data_start_row)
    results = [
        analyze_column(rows, col, name, usl_row, lsl_row, data_start_row)
        for col, name in columns
    ]

    summary = []
    for i, spec in enumerate(RISK_BINS):
        in_bin = [r for r in results if r.bin_index == i]
        summary.append(
            {
                "range": spec["range"],
                "risk_level": spec["risk_level"],
                "quantity": len(in_bin),
                "action": spec["action"],
                "pkeys": [r.name for r in in_bin],
            }
        )
    no_spec = [r.name for r in results if r.usl is None and r.lsl is None]
    not_computed = [
        r.name
        for r in results
        if (r.usl is not None or r.lsl is not None) and r.effective_cpk is None
    ]
    return {
        "summary": summary,
        "foms": [vars(r) for r in results],
        "total_foms": len(results),
        "no_spec_pkeys": no_spec,
        "not_computed_pkeys": not_computed,
        "data_rows_used": max(0, len(rows) - data_start_row),
    }
