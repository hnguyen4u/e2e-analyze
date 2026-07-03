const RISK_STYLES: Record<string, string> = {
  Risk: "bg-risk/15 text-risk",
  Medium: "bg-medium/15 text-medium",
  Good: "bg-good/15 text-good",
  Excellent: "bg-excellent/15 text-excellent",
};

export function RiskChip({ level }: { level: string | null }) {
  if (!level) return <span className="text-xs text-ink-soft">-</span>;
  const style = RISK_STYLES[level] ?? "bg-fill-2 text-ink-soft";
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${style}`}
    >
      {level}
    </span>
  );
}
