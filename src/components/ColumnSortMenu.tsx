"use client";

import { useEffect, useId, useRef, useState } from "react";
import { COLUMN_SORTS, COLUMN_SORT_HINTS, COLUMN_SORT_LABELS, COLUMN_SORT_SHORT, type ColumnSort } from "@/lib/column-sort";

// The sort control in a column header. A small menu on desktop, a sheet on a phone.
export function ColumnSortMenu({
  stage,
  value,
  sorts = [...COLUMN_SORTS],
  sheet = false,
  onChange,
}: {
  stage: string;
  value: ColumnSort;
  sorts?: ColumnSort[];
  sheet?: boolean;
  onChange: (sort: ColumnSort) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onPointer(event: PointerEvent) {
      if (!sheet && root.current && !root.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open, sheet]);

  function choose(sort: ColumnSort) {
    setOpen(false);
    if (sort !== value) onChange(sort);
  }

  const items = sorts.map((sort) => (
    <button
      key={sort}
      type="button"
      role="menuitemradio"
      aria-checked={sort === value}
      title={COLUMN_SORT_HINTS[sort]}
      className={`flex w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-card ${sheet ? "min-h-11 py-1" : "h-8"} ${
        sort === value ? "font-semibold text-ink" : "text-ink"
      }`}
      onClick={() => choose(sort)}
    >
      <span aria-hidden="true" className="w-3 shrink-0 text-accent">
        {sort === value ? "✓" : ""}
      </span>
      {sheet ? (
        <span className="flex min-w-0 flex-col">
          {COLUMN_SORT_LABELS[sort]}
          <span className="text-xs font-normal text-ink-muted">{COLUMN_SORT_HINTS[sort]}</span>
        </span>
      ) : (
        COLUMN_SORT_LABELS[sort]
      )}
    </button>
  ));

  return (
    <span ref={root} className="relative inline-flex">
      <button
        type="button"
        aria-label={`Sort ${stage}: ${COLUMN_SORT_LABELS[value]}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        title={`Sorted by ${COLUMN_SORT_SHORT[value]}`}
        className={`inline-flex ${sheet ? "h-9 w-9" : "h-6 w-6"} cursor-pointer items-center justify-center rounded text-ink-muted hover:bg-page hover:text-ink`}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => setOpen((current) => !current)}
      >
        <SortIcon />
      </button>
      {open && !sheet ? (
        <div id={menuId} role="menu" aria-label={`Sort ${stage}`} className="absolute right-0 top-full z-30 mt-1 flex w-64 flex-col rounded-lg border border-line bg-raised p-1 shadow-paper">
          {items}
        </div>
      ) : null}
      {open && sheet ? (
        <div className="fixed inset-0 z-50 flex items-end bg-scrim" onClick={() => setOpen(false)}>
          <div
            id={menuId}
            role="dialog"
            aria-modal="true"
            aria-label={`Sort ${stage}`}
            className="w-full rounded-t-xl border-t border-line bg-raised p-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-paper"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="px-2 pb-2 text-sm font-semibold">Sort {stage}</p>
            <div role="menu" aria-label={`Sort ${stage}`} className="flex flex-col">
              {items}
            </div>
            <button type="button" className="mt-2 h-11 w-full cursor-pointer rounded-lg border border-line text-sm" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </span>
  );
}

function SortIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 3v10M2 11l2 2 2-2M9 4h5M9 8h4M9 12h2" />
    </svg>
  );
}
