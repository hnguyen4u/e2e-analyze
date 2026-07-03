import { useMemo, useState } from "react";
import type { FomDetail } from "../../api/types";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { fmtNum } from "../../utils/format";
import { RiskChip } from "../../components/RiskChip";

const NUM_COLS: { key: keyof FomDetail; label: string }[] = [
  { key: "usl", label: "USL" },
  { key: "lsl", label: "LSL" },
  { key: "mean", label: "Mean" },
  { key: "std_within", label: "Std (within)" },
  { key: "cpu", label: "Cpu" },
  { key: "cpl", label: "Cpl" },
  { key: "cpk", label: "Cpk" },
  { key: "ppu", label: "Ppu" },
  { key: "ppl", label: "Ppl" },
  { key: "ppk", label: "Ppk" },
];

/** Per-pkey detail table, worst capability first, filterable by name. */
export function FomTable({ foms }: { foms: FomDetail[] }) {
  const [filter, setFilter] = useState("");
  const debounced = useDebouncedValue(filter, 300);

  const visible = useMemo(() => {
    const needle = debounced.trim().toLowerCase();
    const list = needle ? foms.filter((f) => f.name.toLowerCase().includes(needle)) : foms;
    return [...list].sort(
      (a, b) => (a.effective_cpk ?? Infinity) - (b.effective_cpk ?? Infinity),
    );
  }, [foms, debounced]);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-4">
        <input
          type="search"
          name="pkey-filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by pkey name…"
          className="w-64 rounded-xl border border-line bg-fill px-3 py-2 text-sm outline-none transition-colors duration-150 ease-out placeholder:text-ink-soft/60 focus:border-accent/60"
        />
        <span className="text-xs text-ink-soft">
          {visible.length} of {foms.length} pkeys, worst first
        </span>
      </div>
      <div className="max-h-[32rem] overflow-auto rounded-2xl border border-line bg-panel">
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 bg-panel">
            <tr className="border-b border-line text-left text-[11px] font-semibold text-ink-soft">
              <th className="px-3 py-2.5">Pkey</th>
              {NUM_COLS.map((c) => (
                <th key={c.key} className="px-2 py-2.5 text-right">
                  {c.label}
                </th>
              ))}
              <th className="px-2 py-2.5 text-right">n</th>
              <th className="px-2 py-2.5">Used</th>
              <th className="px-2 py-2.5">Risk</th>
              <th className="px-3 py-2.5">Notes</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((f) => (
              <tr
                key={`${f.name}-${f.column}`}
                className="border-b border-line-soft align-top transition-colors duration-150 ease-out hover:bg-fill"
              >
                <td
                  className="max-w-52 overflow-hidden px-3 py-2 font-mono text-ellipsis whitespace-nowrap"
                  title={f.name}
                >
                  {f.name}
                </td>
                {NUM_COLS.map((c) => (
                  <td
                    key={c.key}
                    className="px-2 py-2 text-right font-mono whitespace-nowrap text-ink-soft"
                  >
                    {fmtNum(f[c.key] as number | null)}
                  </td>
                ))}
                <td className="px-2 py-2 text-right font-mono text-ink-soft">{f.n}</td>
                <td className="px-2 py-2 font-mono whitespace-nowrap">
                  {f.effective_source ? (
                    <>
                      <span className="text-ink-soft">{f.effective_source}</span>{" "}
                      <strong>{fmtNum(f.effective_cpk)}</strong>
                    </>
                  ) : (
                    "-"
                  )}
                </td>
                <td className="px-2 py-2">
                  <RiskChip level={f.risk_level} />
                </td>
                <td className="max-w-56 px-3 py-2 text-ink-soft">
                  {f.note}
                  {f.values_converted_from_text > 0 && (
                    <span className="mr-1 inline-block rounded-full bg-medium/15 px-2 py-0.5 font-mono text-[10px] text-medium">
                      {f.values_converted_from_text} text→number
                    </span>
                  )}
                  {f.invalid_count > 0 && (
                    <span className="inline-block rounded-full bg-risk/15 px-2 py-0.5 font-mono text-[10px] text-risk">
                      {f.invalid_count} unreadable
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
