import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { runCapability } from "../../api/capability";
import type { UploadResponse } from "../../api/types";
import { DelayedSpinner } from "../../components/DelayedSpinner";
import { PkeyList } from "../../components/PkeyList";
import { RiskChip } from "../../components/RiskChip";
import { RowConfigurator, type RowMarks } from "../../components/RowConfigurator";
import { Section } from "../../components/Section";
import { Skeleton } from "../../components/Skeleton";
import { UploadCard } from "../../components/UploadCard";
import { FomTable } from "./FomTable";

export function CapabilityPage() {
  const [upload, setUpload] = useState<UploadResponse | null>(null);
  const [marks, setMarks] = useState<RowMarks | null>(null);
  const analyze = useMutation({ mutationFn: runCapability });

  const onUploaded = (u: UploadResponse) => {
    setUpload(u);
    setMarks({
      headerRow: u.detected.header_row,
      uslRow: u.detected.usl_row,
      lslRow: u.detected.lsl_row,
      dataStartRow: u.detected.data_start_row,
    });
    analyze.reset();
  };

  const hasSpecRow = marks !== null && (marks.uslRow !== null || marks.lslRow !== null);

  const run = () => {
    if (!upload || !marks) return;
    analyze.mutate({
      upload_id: upload.upload_id,
      header_row: marks.headerRow,
      usl_row: marks.uslRow,
      lsl_row: marks.lslRow,
      data_start_row: marks.dataStartRow,
    });
  };

  const data = analyze.data;
  const converted = data ? data.foms.reduce((s, f) => s + f.values_converted_from_text, 0) : 0;

  return (
    <div>
      <div className="rise pt-12 pb-10">
        <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
          Process <span className="display-gradient">capability.</span>
        </h1>
        <p className="mt-3 max-w-xl text-base text-ink-soft">
          Upload a test log, mark the spec rows, and see the risk level of every FOM instantly.
        </p>
      </div>

      <Section step="1" title="Upload a test log" hint="one .csv file from your station">
        <UploadCard label="Test log" upload={upload} onUploaded={onUploaded} />
      </Section>

      {upload && marks && (
        <Section
          step="2"
          title="Mark the rows"
          hint="we pre-filled our best guess, click a row to correct it"
        >
          <RowConfigurator upload={upload} marks={marks} onChange={setMarks} />
          <div className="mt-4 flex items-center gap-4">
            <button
              type="button"
              onClick={run}
              disabled={!hasSpecRow || analyze.isPending}
              className="rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 ease-out hover:bg-accent-deep active:scale-[0.98] disabled:opacity-40"
            >
              Calculate capability
            </button>
            {!hasSpecRow && (
              <span className="text-xs text-ink-soft">
                Mark at least one spec row (USL or LSL) first.
              </span>
            )}
            {analyze.isPending && <DelayedSpinner label="Calculating…" />}
            {analyze.isError && <span className="text-sm text-risk">{analyze.error.message}</span>}
          </div>
        </Section>
      )}

      {analyze.isPending && !data && (
        <Section step="3" title="Results">
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </Section>
      )}

      {data && (
        <div
          className={`transition-opacity duration-150 ease-out ${analyze.isPending ? "opacity-60" : ""}`}
        >
          <Section
            step="3"
            title="Capability summary"
            hint={`${data.total_foms} FOMs · ${data.data_rows_used} data rows`}
          >
            <div className="overflow-x-auto rounded-2xl border border-line bg-panel">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-[11px] font-semibold text-ink-soft">
                    <th className="px-4 py-3">Cpk range</th>
                    <th className="px-4 py-3">Risk level</th>
                    <th className="px-4 py-3 text-right">Pkeys quantity</th>
                    <th className="px-4 py-3">Action needed</th>
                    <th className="px-4 py-3">Pkeys</th>
                  </tr>
                </thead>
                <tbody>
                  {data.summary.map((row) => (
                    <tr key={row.range} className="border-b border-line-soft align-top">
                      <td className="px-4 py-3 font-mono text-xs whitespace-nowrap text-ink-soft">
                        {row.range}
                      </td>
                      <td className="px-4 py-3">
                        <RiskChip level={row.risk_level} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-lg font-semibold">
                        {row.quantity}
                      </td>
                      <td className="max-w-64 px-4 py-3 text-xs text-ink-soft">{row.action}</td>
                      <td className="px-4 py-3">
                        <PkeyList pkeys={row.pkeys} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 space-y-1.5 text-xs text-ink-soft">
              {converted > 0 && (
                <p>
                  {converted} values were stored as text and converted to numbers. The values
                  themselves were kept exactly the same.
                </p>
              )}
              {data.no_spec_pkeys.length > 0 && (
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="whitespace-nowrap">
                    No spec at all ({data.no_spec_pkeys.length}):
                  </span>
                  <PkeyList pkeys={data.no_spec_pkeys} />
                </div>
              )}
              {data.not_computed_pkeys.length > 0 && (
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="whitespace-nowrap">
                    Could not be calculated ({data.not_computed_pkeys.length}):
                  </span>
                  <PkeyList pkeys={data.not_computed_pkeys} />
                </div>
              )}
            </div>
          </Section>

          <Section step="4" title="Per-pkey detail">
            <FomTable foms={data.foms} />
          </Section>
        </div>
      )}
    </div>
  );
}
