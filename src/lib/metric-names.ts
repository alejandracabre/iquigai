import { STAGES, type Pipeline } from "@/lib/constants";
import type { CountRow, GanttBar, JourneyModel } from "@/lib/metrics";
import { reasonLabel, reasonsFor, stageLabel, type StageNames } from "@/lib/stage-names";

// Performance counts with the internal names. This only swaps the words shown
// for column and closing reason names. Job charts follow journey steps, which
// keep their names, so only job closing reasons change there.
export function metricLabeler(names: StageNames | null | undefined, track: Pipeline): (label: string) => string {
  return (label) => {
    if (track === "fractional" && (STAGES.fractional as readonly string[]).includes(label)) return stageLabel(names, track, label);
    if ((reasonsFor(track) as readonly string[]).includes(label)) return reasonLabel(names, track, label);
    return label;
  };
}

// Keeps the internal name in `key`, so colors and sorting still work.
export function renameRows(rows: CountRow[], rename: (label: string) => string): CountRow[] {
  return rows.map((row) => ({ ...row, key: row.key ?? row.label, label: rename(row.label) }));
}

export function renameJourney(model: JourneyModel, rename: (label: string) => string): JourneyModel {
  return {
    sources: model.sources,
    rows: model.rows.map((row) => ({ ...row, label: rename(row.label), exits: row.exits.map((exit) => ({ ...exit, label: rename(exit.label) })) })),
  };
}

export function renameBars(bars: GanttBar[], rename: (label: string) => string): GanttBar[] {
  return bars.map((bar) => ({ ...bar, status: rename(bar.status) }));
}
