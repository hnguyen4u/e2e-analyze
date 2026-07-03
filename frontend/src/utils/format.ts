/** Compact display for measured values and capability indices. */
export function fmtNum(v: number | null | undefined): string {
  if (v === null || v === undefined) return "-";
  if (v === 0) return "0";
  const abs = Math.abs(v);
  if (abs >= 1e6 || abs < 1e-3) return v.toExponential(3);
  return String(Number(v.toPrecision(5)));
}

/** Match ratio 0..1 shown as a percentage, e.g. 0.9524 -> "95.2%". */
export function fmtPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1).replace(/\.0$/, "")}%`;
}
