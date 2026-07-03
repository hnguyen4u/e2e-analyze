import { useState } from "react";

const SHOWN_COLLAPSED = 6;

/** Compact, expandable list of pkey name chips. */
export function PkeyList({ pkeys, emptyText = "-" }: { pkeys: string[]; emptyText?: string }) {
  const [open, setOpen] = useState(false);
  if (pkeys.length === 0) {
    return <span className="text-xs text-ink-soft">{emptyText}</span>;
  }
  const shown = open ? pkeys : pkeys.slice(0, SHOWN_COLLAPSED);
  return (
    <span className="flex flex-wrap items-center gap-1">
      {shown.map((p, i) => (
        <span
          key={`${p}-${i}`}
          className="rounded-full border border-line bg-fill px-2 py-0.5 font-mono text-[11px] text-ink-soft"
        >
          {p}
        </span>
      ))}
      {pkeys.length > SHOWN_COLLAPSED && (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="text-[11px] font-medium text-accent hover:underline"
        >
          {open ? "show less" : `+${pkeys.length - SHOWN_COLLAPSED} more`}
        </button>
      )}
    </span>
  );
}
