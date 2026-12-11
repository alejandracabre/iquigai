import type { BoardCard } from "@/lib/board";
import { STAGES, type Pipeline } from "@/lib/constants";
import { SCORE_HELP } from "@/lib/scores";

// Every board column has its own sort. "Sort all columns by" sets them all at
// once, a column's own menu overrides that, and "Reset to defaults" clears both.

export const COLUMN_SORTS = ["activity", "added-newest", "added-oldest", "match", "fit", "lead-score", "next-step", "days-in-stage", "company"] as const;
export type ColumnSort = (typeof COLUMN_SORTS)[number];

export const COLUMN_SORT_LABELS: Record<ColumnSort, string> = {
  activity: "Last activity",
  "added-newest": "Date added, newest first",
  "added-oldest": "Date added, oldest first",
  match: "Match, highest first",
  fit: "Company fit, highest first",
  "lead-score": "Lead score, highest first",
  "next-step": "Next step date, soonest first",
  "days-in-stage": "Days in this stage, longest first",
  company: "Company A to Z",
};

// Short form for the column header: "Sorted by Match".
export const COLUMN_SORT_SHORT: Record<ColumnSort, string> = {
  activity: "Last activity",
  "added-newest": "Newest",
  "added-oldest": "Oldest",
  match: "Match",
  fit: "Company fit",
  "lead-score": "Lead score",
  "next-step": "Next step",
  "days-in-stage": "Days in stage",
  company: "Company",
};

// A short hint for each sort, shown on hover in the menus.
export const COLUMN_SORT_HINTS: Record<ColumnSort, string> = {
  activity: "Most recent touch first.",
  "added-newest": "Newest cards first.",
  "added-oldest": "Oldest cards first.",
  match: SCORE_HELP.match,
  fit: SCORE_HELP.fit,
  "lead-score": SCORE_HELP.lead,
  "next-step": "Overdue first, then the soonest. No date last.",
  "days-in-stage": "Cards waiting longest in this column first.",
  company: "Alphabetical by company.",
};

// The sorts the menus offer. Company fit only when it is turned on.
export function sortChoices(showFit: boolean): ColumnSort[] {
  return COLUMN_SORTS.filter((sort) => showFit || sort !== "fit");
}

export function isColumnSort(value: unknown): value is ColumnSort {
  return typeof value === "string" && (COLUMN_SORTS as readonly string[]).includes(value);
}

const DEFAULTS: Record<Pipeline, Record<string, ColumnSort>> = {
  job: { Lead: "lead-score", Applied: "next-step", "In progress": "next-step", Offer: "activity", Discarded: "activity" },
  fractional: { Lead: "lead-score", Contacted: "next-step", "In progress": "next-step", Closed: "activity", Lost: "activity" },
};

export function defaultColumnSort(pipeline: Pipeline, stage: string): ColumnSort {
  return DEFAULTS[pipeline][stage] ?? "activity";
}

export type PipelineSortPrefs = { all: ColumnSort | null; columns: Partial<Record<string, ColumnSort>> };
export type BoardSortPrefs = Partial<Record<Pipeline, PipelineSortPrefs>>;

const EMPTY: PipelineSortPrefs = { all: null, columns: {} };

// Reads whatever is stored and keeps only known pipelines, stages and sorts.
export function parseBoardSortPrefs(value: unknown): BoardSortPrefs {
  const prefs: BoardSortPrefs = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return prefs;
  for (const pipeline of Object.keys(STAGES) as Pipeline[]) {
    const parsed = parsePipelinePrefs(pipeline, (value as Record<string, unknown>)[pipeline]);
    if (parsed) prefs[pipeline] = parsed;
  }
  return prefs;
}

export function parsePipelinePrefs(pipeline: Pipeline, value: unknown): PipelineSortPrefs | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const all = isColumnSort(raw.all) ? raw.all : null;
  const columns: Partial<Record<string, ColumnSort>> = {};
  if (raw.columns && typeof raw.columns === "object" && !Array.isArray(raw.columns)) {
    for (const stage of STAGES[pipeline]) {
      const choice = (raw.columns as Record<string, unknown>)[stage];
      if (isColumnSort(choice)) columns[stage] = choice;
    }
  }
  return all || Object.keys(columns).length ? { all, columns } : null;
}

// What the server stores after saving one pipeline. null resets that pipeline.
// The other pipeline's choices are kept.
export function mergeSavedSorts(stored: unknown, pipeline: Pipeline, value: unknown): BoardSortPrefs {
  const prefs = parseBoardSortPrefs(stored);
  const next = value === null ? null : parsePipelinePrefs(pipeline, value);
  if (next) prefs[pipeline] = next;
  else delete prefs[pipeline];
  return prefs;
}

export function pipelinePrefs(prefs: BoardSortPrefs, pipeline: Pipeline): PipelineSortPrefs {
  return prefs[pipeline] ?? EMPTY;
}

// A column's own choice, else the "all columns" choice, else its default.
// With Company fit hidden, a saved "fit" choice is skipped, not deleted.
export function columnSortFor(prefs: BoardSortPrefs, pipeline: Pipeline, stage: string, showFit = true): ColumnSort {
  const own = pipelinePrefs(prefs, pipeline);
  const usable = (sort: ColumnSort | null | undefined) => (sort && (showFit || sort !== "fit") ? sort : null);
  return usable(own.columns[stage]) ?? usable(own.all) ?? defaultColumnSort(pipeline, stage);
}

// "Sort all columns by" sets every column, so earlier column choices are cleared.
export function sortAllColumns(prefs: BoardSortPrefs, pipeline: Pipeline, sort: ColumnSort): BoardSortPrefs {
  return { ...prefs, [pipeline]: { all: sort, columns: {} } };
}

export function sortOneColumn(prefs: BoardSortPrefs, pipeline: Pipeline, stage: string, sort: ColumnSort): BoardSortPrefs {
  const own = pipelinePrefs(prefs, pipeline);
  return { ...prefs, [pipeline]: { all: own.all, columns: { ...own.columns, [stage]: sort } } };
}

export function resetColumnSorts(prefs: BoardSortPrefs, pipeline: Pipeline): BoardSortPrefs {
  const next = { ...prefs };
  delete next[pipeline];
  return next;
}

export function isDefaultSorting(prefs: BoardSortPrefs, pipeline: Pipeline, showFit = true): boolean {
  return STAGES[pipeline].every((stage) => columnSortFor(prefs, pipeline, stage, showFit) === defaultColumnSort(pipeline, stage));
}

// The top control shows one sort when every column uses it, otherwise "mixed".
export function allColumnsValue(prefs: BoardSortPrefs, pipeline: Pipeline, showFit = true): ColumnSort | "mixed" {
  const sorts = new Set(STAGES[pipeline].map((stage) => columnSortFor(prefs, pipeline, stage, showFit)));
  return sorts.size === 1 ? [...sorts][0]! : "mixed";
}

export function sortColumn(cards: BoardCard[], sort: ColumnSort): BoardCard[] {
  const compare = COMPARE[sort];
  return [...cards].sort((a, b) => compare(a, b) || byCompany(a, b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

const COMPARE: Record<ColumnSort, (a: BoardCard, b: BoardCard) => number> = {
  activity: (a, b) => desc(activityAt(a), activityAt(b)),
  "added-newest": (a, b) => desc(time(a.createdAt), time(b.createdAt)),
  "added-oldest": (a, b) => asc(time(a.createdAt), time(b.createdAt)),
  match: (a, b) => desc(a.matchRate, b.matchRate),
  fit: (a, b) => desc(a.companyFit, b.companyFit),
  "lead-score": (a, b) => desc(a.leadScore, b.leadScore),
  // Past dates sort first, so overdue cards are on top.
  "next-step": (a, b) => asc(time(a.nextStepDate), time(b.nextStepDate)),
  // The earliest stage entry has been there longest.
  "days-in-stage": (a, b) => asc(time(a.stageEnteredAt), time(b.stageEnteredAt)),
  company: () => 0,
};

// Missing values always go last, in either direction.
function desc(left: number | null, right: number | null): number {
  if (left == null || right == null) return missing(left, right);
  return right - left;
}

function asc(left: number | null, right: number | null): number {
  if (left == null || right == null) return missing(left, right);
  return left - right;
}

function missing(left: number | null, right: number | null): number {
  if (left == null && right == null) return 0;
  return left == null ? 1 : -1;
}

function time(value: string | null | undefined): number | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function activityAt(card: BoardCard): number | null {
  return time(card.lastTouchDate ?? card.firstContactDate ?? card.updatedAt);
}

function byCompany(a: BoardCard, b: BoardCard): number {
  return (a.company || a.name).localeCompare(b.company || b.name, undefined, { sensitivity: "base" });
}
