"use client";

import { useDroppable } from "@dnd-kit/core";
import { stageDropId } from "@/lib/board";
import { stageChipClass } from "@/lib/status";
import { ColumnSortMenu } from "@/components/ColumnSortMenu";
import { COLUMN_SORT_SHORT, type ColumnSort } from "@/lib/column-sort";

export function Column({
  stage,
  label,
  count,
  collapsed = false,
  fill = false,
  onToggle,
  sort,
  sorts,
  sheet = false,
  onSort,
  children,
}: {
  stage: string;
  label?: string;
  count: number;
  collapsed?: boolean;
  fill?: boolean;
  onToggle?: () => void;
  sort?: ColumnSort;
  sorts?: ColumnSort[];
  sheet?: boolean;
  onSort?: (sort: ColumnSort) => void;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stageDropId(stage) });
  const tone = "border border-line bg-card";
  const name = label || stage;

  if (collapsed) {
    return (
      <section ref={setNodeRef} className={`flex h-full w-12 shrink-0 rounded-lg ${tone} ${isOver ? "ring-2 ring-accent" : ""}`}>
        <button type="button" className="flex flex-1 flex-col items-center gap-2 px-1 py-3" onClick={onToggle} aria-expanded={false}>
          <span className="text-xs">{count}</span>
          <span className="text-sm [writing-mode:vertical-rl]">{name}</span>
        </button>
      </section>
    );
  }

  return (
    <section
      ref={setNodeRef}
      className={`flex h-full flex-col rounded-lg ${fill ? "w-full" : "w-72 shrink-0"} ${tone} ${isOver ? "ring-2 ring-accent" : ""}`}
    >
      <header className="flex flex-col gap-0.5 px-3 py-2 text-sm">
        <div className="flex items-center justify-between">
          <h2 className={`rounded-full px-2 py-0.5 text-xs font-semibold ${stageChipClass(stage)}`}>{name}</h2>
          <span className="flex items-center gap-1 text-xs text-ink-muted">
            {count}
            {sort && onSort ? <ColumnSortMenu stage={name} value={sort} sorts={sorts} sheet={sheet} onChange={onSort} /> : null}
            {onToggle ? (
              <button type="button" className="rounded px-1 text-ink-muted hover:text-accent" onClick={onToggle} aria-expanded>
                Hide
              </button>
            ) : null}
          </span>
        </div>
        {sort ? <p className="px-2 text-xs text-ink-muted">Sorted by {COLUMN_SORT_SHORT[sort]}</p> : null}
      </header>
      <div className="flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">{children}</div>
    </section>
  );
}
