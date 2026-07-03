import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { runCompare } from "../../api/compare";
import type { PairRow, RowConfigPayload, UploadResponse } from "../../api/types";
import { DelayedSpinner } from "../../components/DelayedSpinner";
import { PkeyList } from "../../components/PkeyList";
import { RowConfigurator, type RowMarks } from "../../components/RowConfigurator";
import { Section } from "../../components/Section";
import { Skeleton } from "../../components/Skeleton";
import { UploadCard } from "../../components/UploadCard";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { fmtNum, fmtPercent } from "../../utils/format";

const CATEGORY_META: Record<string, { label: string; chip: string }> = {
  both_no_spec: {
    label: "No spec at either station",
    chip: "border border-line bg-fill text-ink-soft",
  },
  upstream_only_spec: { label: "Risk · downstream has no spec", chip: "bg-risk/15 text-risk" },
  downstream_tighter: { label: "Risk · downstream tighter", chip: "bg-risk/15 text-risk" },
  no_guardband: { label: "Same spec · no guardband", chip: "bg-medium/15 text-medium" },
  guardband_at_downstream: { label: "Guardband at downstream", chip: "bg-good/15 text-good" },
  downstream_only_spec: {
    label: "Only downstream has spec",
    chip: "bg-accent/15 text-accent",
  },
};

function CategoryChip({ category }: { category: string }) {
  const meta = CATEGORY_META[category] ?? { label: category, chip: "bg-fill-2 text-ink-soft" };
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${meta.chip}`}
    >
      {meta.label}
    </span>
  );
}

interface SideState {
  upload: UploadResponse | null;
  marks: RowMarks | null;
}

function toPayload(upload: UploadResponse, marks: RowMarks): RowConfigPayload {
  return {
    upload_id: upload.upload_id,
    header_row: marks.headerRow,
    usl_row: marks.uslRow,
    lsl_row: marks.lslRow,
    data_start_row: marks.dataStartRow,
  };
}

function sideReady(s: SideState): boolean {
  return (
    s.upload !== null && s.marks !== null && (s.marks.uslRow !== null || s.marks.lslRow !== null)
  );
}

function LogSide({
  label,
  side,
  onSide,
}: {
  label: string;
  side: SideState;
  onSide: (s: SideState) => void;
}) {
  const onUploaded = (u: UploadResponse) => {
    onSide({
      upload: u,
      marks: {
        headerRow: u.detected.header_row,
        uslRow: u.detected.usl_row,
        lslRow: u.detected.lsl_row,
        dataStartRow: u.detected.data_start_row,
      },
    });
  };
  return (
    <div className="min-w-0">
      <UploadCard label={label} upload={side.upload} onUploaded={onUploaded} />
      {side.upload && side.marks && (
        <div className="mt-3">
          <RowConfigurator
            upload={side.upload}
            marks={side.marks}
            onChange={(marks) => onSide({ ...side, marks })}
          />
        </div>
      )}
    </div>
  );
}

export function ComparePage() {
  const [upstream, setUpstream] = useState<SideState>({ upload: null, marks: null });
  const [downstream, setDownstream] = useState<SideState>({ upload: null, marks: null });
  const compare = useMutation({ mutationFn: runCompare });

  const ready = sideReady(upstream) && sideReady(downstream);

  const run = () => {
    if (!upstream.upload || !upstream.marks || !downstream.upload || !downstream.marks) return;
    compare.mutate({
      upstream: toPayload(upstream.upload, upstream.marks),
      downstream: toPayload(downstream.upload, downstream.marks),
    });
  };

  const data = compare.data;

  const [filter, setFilter] = useState("");
  const [category, setCategory] = useState("all");
  const debounced = useDebouncedValue(filter, 300);
  const visiblePairs = useMemo(() => {
    if (!data) return [];
    const needle = debounced.trim().toLowerCase();
    return data.pairs.filter((p: PairRow) => {
      if (category !== "all" && p.category !== category) return false;
      if (!needle) return true;
      return (
        p.upstream_name.toLowerCase().includes(needle) ||
        p.downstream_name.toLowerCase().includes(needle)
      );
    });
  }, [data, debounced, category]);

  return (
    <div>
      <div className="rise pt-12 pb-10">
        <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
          Spec <span className="display-gradient">comparison.</span>
        </h1>
        <p className="mt-3 max-w-xl text-base text-ink-soft">
          Pair FOMs across upstream and downstream stations to spot missing specs and guardbands.
        </p>
      </div>

      <Section
        step="1"
        title="Upload both test logs"
        hint="same test function, two stations"
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <LogSide label="Upstream station" side={upstream} onSide={setUpstream} />
          <LogSide label="Downstream station" side={downstream} onSide={setDownstream} />
        </div>
        <div className="mt-4 flex items-center gap-4">
          <button
            type="button"
            onClick={run}
            disabled={!ready || compare.isPending}
            className="rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 ease-out hover:bg-accent-deep active:scale-[0.98] disabled:opacity-40"
          >
            Compare specs
          </button>
          {!ready && (
            <span className="text-xs text-ink-soft">
              Upload both files and mark at least one spec row (USL or LSL) on each.
            </span>
          )}
          {compare.isPending && <DelayedSpinner label="Comparing…" />}
          {compare.isError && <span className="text-sm text-risk">{compare.error.message}</span>}
        </div>
      </Section>

      {compare.isPending && !data && (
        <Section step="2" title="Comparison results">
          <div className="space-y-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        </Section>
      )}

      {data && (
        <div
          className={`transition-opacity duration-150 ease-out ${compare.isPending ? "opacity-60" : ""}`}
        >
          <Section
            step="2"
            title="Comparison summary"
            hint={`${data.paired_count} pairs from ${data.upstream_total_foms} upstream and ${data.downstream_total_foms} downstream FOMs`}
          >
            <div className="overflow-x-auto rounded-2xl border border-line bg-panel">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-[11px] font-semibold text-ink-soft">
                    <th className="px-4 py-3">What we checked</th>
                    <th className="px-4 py-3 text-right">Count</th>
                    <th className="px-4 py-3 text-right">Out of</th>
                    <th className="px-4 py-3">Pkeys</th>
                  </tr>
                </thead>
                <tbody>
                  {data.summary.map((row) => (
                    <tr key={row.metric} className="border-b border-line-soft align-top">
                      <td className="max-w-72 px-4 py-3 text-xs">{row.metric}</td>
                      <td className="px-4 py-3 text-right font-mono text-lg font-semibold">
                        {row.count}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-ink-soft">
                        {row.of_total}
                      </td>
                      <td className="px-4 py-3">
                        <PkeyList pkeys={row.pkeys} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 space-y-1.5 text-xs text-ink-soft">
              {data.upstream_unmatched.length > 0 && (
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="whitespace-nowrap">
                    Upstream pkeys with no match ({data.upstream_unmatched.length}):
                  </span>
                  <PkeyList pkeys={data.upstream_unmatched} />
                </div>
              )}
              {data.downstream_unmatched.length > 0 && (
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="whitespace-nowrap">
                    Downstream pkeys with no match ({data.downstream_unmatched.length}):
                  </span>
                  <PkeyList pkeys={data.downstream_unmatched} />
                </div>
              )}
            </div>
          </Section>

          <Section step="3" title="Matched pairs" hint="fuzzy name match at 92% or better">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <input
                type="search"
                name="pair-filter"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter by pkey name…"
                className="w-64 rounded-xl border border-line bg-fill px-3 py-2 text-sm outline-none transition-colors duration-150 ease-out placeholder:text-ink-soft/60 focus:border-accent/60"
              />
              <select
                name="pair-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-xl border border-line bg-fill px-3 py-2 text-sm outline-none focus:border-accent/60"
              >
                <option value="all">All categories</option>
                {Object.entries(CATEGORY_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
              <span className="ml-auto text-xs text-ink-soft">
                {visiblePairs.length} of {data.pairs.length} pairs
              </span>
            </div>
            <div className="max-h-[32rem] overflow-auto rounded-2xl border border-line bg-panel">
              <table className="w-full border-collapse text-xs">
                <thead className="sticky top-0 bg-panel">
                  <tr className="border-b border-line text-left text-[11px] font-semibold text-ink-soft">
                    <th className="px-4 py-2.5">Upstream pkey</th>
                    <th className="px-4 py-2.5">Downstream pkey</th>
                    <th className="px-2 py-2.5 text-right">Match</th>
                    <th className="px-2 py-2.5 text-right">Up USL</th>
                    <th className="px-2 py-2.5 text-right">Up LSL</th>
                    <th className="px-2 py-2.5 text-right">Down USL</th>
                    <th className="px-2 py-2.5 text-right">Down LSL</th>
                    <th className="px-4 py-2.5">Category</th>
                  </tr>
                </thead>
                <tbody>
                  {visiblePairs.map((p) => (
                    <tr
                      key={`${p.upstream_name}-${p.downstream_name}`}
                      className="border-b border-line-soft transition-colors duration-150 ease-out hover:bg-fill"
                    >
                      <td
                        className="max-w-48 overflow-hidden px-4 py-2 font-mono text-ellipsis whitespace-nowrap"
                        title={p.upstream_name}
                      >
                        {p.upstream_name}
                      </td>
                      <td
                        className="max-w-48 overflow-hidden px-4 py-2 font-mono text-ellipsis whitespace-nowrap"
                        title={p.downstream_name}
                      >
                        {p.downstream_name}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-ink-soft">
                        {fmtPercent(p.match_ratio)}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-ink-soft">
                        {fmtNum(p.upstream_usl)}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-ink-soft">
                        {fmtNum(p.upstream_lsl)}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-ink-soft">
                        {fmtNum(p.downstream_usl)}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-ink-soft">
                        {fmtNum(p.downstream_lsl)}
                      </td>
                      <td className="px-4 py-2">
                        <CategoryChip category={p.category} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </div>
      )}
    </div>
  );
}
