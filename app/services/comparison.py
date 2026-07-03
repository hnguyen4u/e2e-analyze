"""Upstream vs downstream FOM spec comparison with fuzzy pkey pairing."""

from __future__ import annotations

import math
from difflib import SequenceMatcher

from app.services.capability import fom_columns
from app.services.parsing import cell, parse_spec_limit

FUZZY_THRESHOLD = 0.92

# Pair categories
BOTH_NO_SPEC = "both_no_spec"
UPSTREAM_ONLY_SPEC = "upstream_only_spec"  # downstream has no spec: risk
DOWNSTREAM_ONLY_SPEC = "downstream_only_spec"
NO_GUARDBAND = "no_guardband"  # identical specs
GUARDBAND = "guardband_at_downstream"  # upstream tighter, downstream looser
DOWNSTREAM_TIGHTER = "downstream_tighter"  # risk: upstream does not screen


def similarity(a: str, b: str) -> float:
    return SequenceMatcher(None, a.strip().lower(), b.strip().lower()).ratio()


def pair_names(upstream: list[str], downstream: list[str]) -> tuple[list[tuple[int, int, float]], list[int], list[int]]:
    """Pair FOM names: exact (case-insensitive) first, then best fuzzy >= 92%.

    Returns (pairs as (up_idx, down_idx, ratio), unmatched_up, unmatched_down).
    """
    up_free = set(range(len(upstream)))
    down_free = set(range(len(downstream)))
    pairs: list[tuple[int, int, float]] = []

    down_by_name: dict[str, list[int]] = {}
    for j in down_free:
        down_by_name.setdefault(downstream[j].strip().lower(), []).append(j)
    for i in sorted(up_free):
        key = upstream[i].strip().lower()
        candidates = [j for j in down_by_name.get(key, []) if j in down_free]
        if candidates:
            j = candidates[0]
            pairs.append((i, j, 1.0))
            up_free.discard(i)
            down_free.discard(j)

    # Fuzzy: greedy best-ratio-first over remaining names.
    scored = [
        (similarity(upstream[i], downstream[j]), i, j)
        for i in up_free
        for j in down_free
    ]
    scored.sort(key=lambda t: (-t[0], t[1], t[2]))
    for ratio, i, j in scored:
        if ratio < FUZZY_THRESHOLD:
            break
        if i in up_free and j in down_free:
            pairs.append((i, j, ratio))
            up_free.discard(i)
            down_free.discard(j)

    pairs.sort(key=lambda p: p[0])
    return pairs, sorted(up_free), sorted(down_free)


def _limits_equal(a: float | None, b: float | None) -> bool:
    if a is None or b is None:
        return a is None and b is None
    return math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-12)


def classify_pair(
    up_usl: float | None,
    up_lsl: float | None,
    down_usl: float | None,
    down_lsl: float | None,
) -> str:
    up_has = up_usl is not None or up_lsl is not None
    down_has = down_usl is not None or down_lsl is not None
    if not up_has and not down_has:
        return BOTH_NO_SPEC
    if up_has and not down_has:
        return UPSTREAM_ONLY_SPEC
    if down_has and not up_has:
        return DOWNSTREAM_ONLY_SPEC

    # Both have a spec. A missing limit on one side counts as infinitely
    # loose on that side. Compare each side for who is tighter.
    u_usl = up_usl if up_usl is not None else math.inf
    d_usl = down_usl if down_usl is not None else math.inf
    u_lsl = up_lsl if up_lsl is not None else -math.inf
    d_lsl = down_lsl if down_lsl is not None else -math.inf

    usl_equal = _limits_equal(up_usl, down_usl)
    lsl_equal = _limits_equal(up_lsl, down_lsl)
    if usl_equal and lsl_equal:
        return NO_GUARDBAND
    # Downstream tighter on any side means upstream lets through units that
    # downstream will reject: that is the risk case.
    down_tighter_upper = not usl_equal and d_usl < u_usl
    down_tighter_lower = not lsl_equal and d_lsl > u_lsl
    if down_tighter_upper or down_tighter_lower:
        return DOWNSTREAM_TIGHTER
    return GUARDBAND


def _spec_map(
    rows: list[list[str]],
    header_row: int,
    usl_row: int | None,
    lsl_row: int | None,
    data_start_row: int,
) -> list[dict]:
    out = []
    for col, name in fom_columns(rows, header_row, usl_row, lsl_row, data_start_row):
        usl = parse_spec_limit(cell(rows, usl_row, col)) if usl_row is not None else None
        lsl = parse_spec_limit(cell(rows, lsl_row, col)) if lsl_row is not None else None
        out.append({"name": name, "usl": usl, "lsl": lsl})
    return out


def compare_files(
    up_rows: list[list[str]],
    up_cfg: dict,
    down_rows: list[list[str]],
    down_cfg: dict,
) -> dict:
    up = _spec_map(up_rows, **up_cfg)
    down = _spec_map(down_rows, **down_cfg)
    pairs, up_unmatched, down_unmatched = pair_names(
        [f["name"] for f in up], [f["name"] for f in down]
    )

    pair_rows = []
    counts: dict[str, list[dict]] = {
        BOTH_NO_SPEC: [],
        UPSTREAM_ONLY_SPEC: [],
        DOWNSTREAM_ONLY_SPEC: [],
        NO_GUARDBAND: [],
        GUARDBAND: [],
        DOWNSTREAM_TIGHTER: [],
    }
    for i, j, ratio in pairs:
        category = classify_pair(up[i]["usl"], up[i]["lsl"], down[j]["usl"], down[j]["lsl"])
        row = {
            "upstream_name": up[i]["name"],
            "downstream_name": down[j]["name"],
            "match_ratio": round(ratio, 4),
            "upstream_usl": up[i]["usl"],
            "upstream_lsl": up[i]["lsl"],
            "downstream_usl": down[j]["usl"],
            "downstream_lsl": down[j]["lsl"],
            "category": category,
        }
        pair_rows.append(row)
        counts[category].append(row)

    def names(cat: str) -> list[str]:
        return [f"{r['upstream_name']} ↔ {r['downstream_name']}" for r in counts[cat]]

    up_no_spec = [f["name"] for f in up if f["usl"] is None and f["lsl"] is None]
    down_no_spec = [f["name"] for f in down if f["usl"] is None and f["lsl"] is None]

    summary = [
        {
            "metric": "Upstream FOMs without spec",
            "count": len(up_no_spec),
            "of_total": len(up),
            "pkeys": up_no_spec,
        },
        {
            "metric": "Downstream FOMs without spec",
            "count": len(down_no_spec),
            "of_total": len(down),
            "pkeys": down_no_spec,
        },
        {
            "metric": "Paired FOMs: both without spec",
            "count": len(counts[BOTH_NO_SPEC]),
            "of_total": len(pairs),
            "pkeys": names(BOTH_NO_SPEC),
        },
        {
            "metric": "Paired FOMs at risk: upstream has spec but downstream has none",
            "count": len(counts[UPSTREAM_ONLY_SPEC]),
            "of_total": len(pairs),
            "pkeys": names(UPSTREAM_ONLY_SPEC),
        },
        {
            "metric": "Paired FOMs at risk: downstream spec is tighter than upstream",
            "count": len(counts[DOWNSTREAM_TIGHTER]),
            "of_total": len(pairs),
            "pkeys": names(DOWNSTREAM_TIGHTER),
        },
        {
            "metric": "Paired FOMs with same spec (no guardband at downstream)",
            "count": len(counts[NO_GUARDBAND]),
            "of_total": len(pairs),
            "pkeys": names(NO_GUARDBAND),
        },
        {
            "metric": "Paired FOMs with guardband at downstream (upstream tighter)",
            "count": len(counts[GUARDBAND]),
            "of_total": len(pairs),
            "pkeys": names(GUARDBAND),
        },
        {
            "metric": "Paired FOMs: only downstream has spec",
            "count": len(counts[DOWNSTREAM_ONLY_SPEC]),
            "of_total": len(pairs),
            "pkeys": names(DOWNSTREAM_ONLY_SPEC),
        },
    ]

    return {
        "summary": summary,
        "pairs": pair_rows,
        "upstream_total_foms": len(up),
        "downstream_total_foms": len(down),
        "paired_count": len(pairs),
        "upstream_unmatched": [up[i]["name"] for i in up_unmatched],
        "downstream_unmatched": [down[j]["name"] for j in down_unmatched],
    }
