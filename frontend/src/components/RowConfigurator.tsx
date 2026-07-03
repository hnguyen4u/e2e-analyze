import { useState } from "react";
import type { UploadResponse } from "../api/types";

export interface RowMarks {
  headerRow: number;
  uslRow: number | null;
  lslRow: number | null;
  dataStartRow: number;
}

type RoleKey = "header" | "usl" | "lsl" | "data";

const ROLES: {
  key: RoleKey;
  label: string;
  tag: string;
  optional: boolean;
  active: string;
  idle: string;
  rowBg: string;
  tagColor: string;
}[] = [
  {
    key: "header",
    label: "Header row",
    tag: "HDR",
    optional: false,
    active: "border-role-header/50 bg-role-header/15 text-role-header",
    idle: "border-line text-ink-soft hover:border-line-strong hover:text-ink",
    rowBg: "bg-role-header/10",
    tagColor: "text-role-header",
  },
  {
    key: "usl",
    label: "USL row",
    tag: "USL",
    optional: true,
    active: "border-role-usl/50 bg-role-usl/15 text-role-usl",
    idle: "border-line text-ink-soft hover:border-line-strong hover:text-ink",
    rowBg: "bg-role-usl/10",
    tagColor: "text-role-usl",
  },
  {
    key: "lsl",
    label: "LSL row",
    tag: "LSL",
    optional: true,
    active: "border-role-lsl/50 bg-role-lsl/15 text-role-lsl",
    idle: "border-line text-ink-soft hover:border-line-strong hover:text-ink",
    rowBg: "bg-role-lsl/10",
    tagColor: "text-role-lsl",
  },
  {
    key: "data",
    label: "Data starts at",
    tag: "DATA",
    optional: false,
    active: "border-role-data/50 bg-role-data/15 text-role-data",
    idle: "border-line text-ink-soft hover:border-line-strong hover:text-ink",
    rowBg: "bg-role-data/10",
    tagColor: "text-role-data",
  },
];

function roleValue(marks: RowMarks, role: RoleKey): number | null {
  if (role === "header") return marks.headerRow;
  if (role === "usl") return marks.uslRow;
  if (role === "lsl") return marks.lslRow;
  return marks.dataStartRow;
}

/** Preview grid where the user marks which row is which by clicking. */
export function RowConfigurator({
  upload,
  marks,
  onChange,
}: {
  upload: UploadResponse;
  marks: RowMarks;
  onChange: (marks: RowMarks) => void;
}) {
  const [active, setActive] = useState<RoleKey>("header");

  const assign = (row: number) => {
    const next = { ...marks };
    if (active === "header") next.headerRow = row;
    else if (active === "usl") next.uslRow = row;
    else if (active === "lsl") next.lslRow = row;
    else next.dataStartRow = row;
    onChange(next);
    const order: RoleKey[] = ["header", "usl", "lsl", "data"];
    const idx = order.indexOf(active);
    if (idx < order.length - 1) setActive(order[idx + 1]);
  };

  const clearRole = (role: "usl" | "lsl") => {
    onChange(role === "usl" ? { ...marks, uslRow: null } : { ...marks, lslRow: null });
  };

  const activeRole = ROLES.find((r) => r.key === active)!;

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {ROLES.map((role) => {
          const value = roleValue(marks, role.key);
          return (
            <span key={role.key} className="flex items-center">
              <button
                type="button"
                onClick={() => setActive(role.key)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 ease-out ${
                  active === role.key ? role.active : role.idle
                }`}
              >
                <span className="font-mono font-bold">{role.tag}</span> {role.label}
                {" · "}
                {value === null ? "none" : `row ${value + 1}`}
              </button>
              {role.optional && value !== null && (
                <button
                  type="button"
                  onClick={() => clearRole(role.key as "usl" | "lsl")}
                  title={`This file has no ${role.tag} row`}
                  className="ml-1 rounded-full px-1 text-xs text-ink-soft hover:text-risk"
                >
                  ✕
                </button>
              )}
            </span>
          );
        })}
      </div>
      <p className="mb-2 text-xs text-ink-soft">
        Now click the row below that is the <strong className="text-ink">{activeRole.label.toLowerCase()}</strong>
        {activeRole.optional && " (or press ✕ on its button if this file doesn't have one)"}.
      </p>
      <div className="max-h-80 overflow-auto rounded-2xl border border-line bg-panel">
        <table className="w-full border-collapse font-mono text-xs">
          <tbody>
            {upload.preview.map((row, i) => {
              const tags = ROLES.filter((r) => roleValue(marks, r.key) === i);
              const bg = tags.length > 0 ? tags[0].rowBg : "";
              const inData = i >= marks.dataStartRow;
              return (
                <tr
                  key={i}
                  onClick={() => assign(i)}
                  className={`cursor-pointer border-b border-line-soft transition-colors duration-150 ease-out hover:bg-fill ${bg}`}
                >
                  <td className="sticky left-0 min-w-20 border-r border-line bg-panel px-2.5 py-1.5 whitespace-nowrap">
                    <span className="text-ink-soft">{i + 1}</span>
                    {tags.map((t) => (
                      <span key={t.key} className={`ml-1.5 font-bold ${t.tagColor}`}>
                        {t.tag}
                      </span>
                    ))}
                    {tags.length === 0 && inData && (
                      <span className="ml-1.5 text-role-data">·</span>
                    )}
                  </td>
                  {row.map((cellValue, j) => (
                    <td
                      key={j}
                      title={cellValue}
                      className="max-w-36 overflow-hidden px-2.5 py-1.5 text-ellipsis whitespace-nowrap text-ink-soft"
                    >
                      {cellValue}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-ink-soft">
        Showing {upload.preview.length} of {upload.total_rows} rows. A green mark means the row
        counts as data.
      </p>
    </div>
  );
}
