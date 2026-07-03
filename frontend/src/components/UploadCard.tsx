import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { uploadCsv } from "../api/uploads";
import type { UploadResponse } from "../api/types";
import { DelayedSpinner } from "./DelayedSpinner";

export function UploadCard({
  label,
  upload,
  onUploaded,
}: {
  label: string;
  upload: UploadResponse | null;
  onUploaded: (u: UploadResponse) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const mutation = useMutation({ mutationFn: uploadCsv, onSuccess: onUploaded });

  const pick = (file: File | undefined) => {
    if (file) mutation.mutate(file);
  };

  return (
    <div
      className={`rounded-2xl border border-dashed p-5 transition-colors duration-150 ease-out ${
        dragOver ? "border-accent bg-accent/10" : "border-line-strong bg-panel"
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        pick(e.dataTransfer.files[0]);
      }}
    >
      <div className="flex min-h-12 items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs font-medium text-ink-soft">{label}</div>
          {upload ? (
            <>
              <div className="truncate text-sm font-semibold">{upload.filename}</div>
              <div className="font-mono text-xs text-ink-soft">
                {upload.total_rows} rows · {upload.total_columns} columns
              </div>
            </>
          ) : (
            <div className="text-sm text-ink-soft">Drag a .csv file here, or choose one</div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {mutation.isPending && <DelayedSpinner label="Reading file…" />}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-white transition-[background-color,transform] duration-150 ease-out hover:bg-accent-deep active:scale-[0.98]"
          >
            {upload ? "Replace file" : "Choose file"}
          </button>
        </div>
      </div>
      {mutation.isError && <p className="mt-2 text-sm text-risk">{mutation.error.message}</p>}
      <input
        ref={inputRef}
        type="file"
        name="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.currentTarget.value = "";
        }}
      />
    </div>
  );
}
