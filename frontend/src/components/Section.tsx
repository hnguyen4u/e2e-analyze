import type { ReactNode } from "react";

/** A numbered step in the analysis flow (real stepper semantics, not decoration). */
export function Section({
  step,
  title,
  hint,
  children,
}: {
  step: string;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="rise mb-10">
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex h-6 w-6 items-center justify-center rounded-full border border-line-strong font-mono text-[11px] text-ink-soft">
          {step}
        </span>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {hint && <span className="text-sm text-ink-soft">{hint}</span>}
      </div>
      {children}
    </section>
  );
}
