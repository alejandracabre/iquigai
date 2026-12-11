import { CLOSED_REASONS, LOST_REASONS, PIPELINES, STAGES, type Pipeline } from "@/lib/constants";

// Custom column and closing reason names. Display only: the stored stage and
// closedReason values, the rules, follow-ups, scores and metrics keep the
// internal names. A blank or missing name falls back to the internal one.

export const STAGE_NAME_MAX = 24;

export type PipelineNames = {
  stages: Record<string, string>;
  reasons: Record<string, string>;
};

export type StageNames = Record<Pipeline, PipelineNames>;

export const CLASSIC_STAGE_NAMES: StageNames = {
  job: { stages: {}, reasons: {} },
  fractional: { stages: {}, reasons: {} },
};

export function reasonsFor(pipeline: Pipeline): readonly string[] {
  return pipeline === "fractional" ? LOST_REASONS : CLOSED_REASONS;
}

export type StageThemeId = "classic" | "doors" | "garden" | "journey";

export type StageTheme = {
  id: StageThemeId;
  label: string;
  stages: Record<Pipeline, readonly string[]>;
};

const GARDEN = ["Seeds", "Planted", "Growing", "Harvest", "Compost"] as const;
const JOURNEY = ["Curious", "Reached out", "In conversation", "Yes", "Let go"] as const;

export const STAGE_THEMES: readonly StageTheme[] = [
  { id: "classic", label: "Classic", stages: { job: STAGES.job, fractional: STAGES.fractional } },
  {
    id: "doors",
    label: "Doors",
    stages: {
      job: ["Possibilities", "Knocked", "Open doors", "Invitation", "Closed doors"],
      fractional: ["Possibilities", "Reached out", "Open doors", "Partnership", "Closed doors"],
    },
  },
  { id: "garden", label: "Garden", stages: { job: GARDEN, fractional: GARDEN } },
  { id: "journey", label: "Journey", stages: { job: JOURNEY, fractional: JOURNEY } },
];

function tidy(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function cleanMap(raw: unknown, keys: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== "object") return out;
  const source = raw as Record<string, unknown>;
  for (const key of keys) {
    const name = tidy(source[key]).slice(0, STAGE_NAME_MAX).trim();
    if (name && name !== key) out[key] = name;
  }
  return out;
}

// Reads whatever is stored. Unknown keys, blanks and names equal to the
// internal name are dropped, so a fresh install reads as Classic.
export function cleanStageNames(raw: unknown): StageNames {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: StageNames = { job: { stages: {}, reasons: {} }, fractional: { stages: {}, reasons: {} } };
  for (const pipeline of PIPELINES) {
    const entry = source[pipeline] && typeof source[pipeline] === "object" ? (source[pipeline] as Record<string, unknown>) : {};
    out[pipeline] = {
      stages: cleanMap(entry.stages, STAGES[pipeline]),
      reasons: cleanMap(entry.reasons, reasonsFor(pipeline)),
    };
  }
  return out;
}

function checkList(kind: "column" | "reason", keys: readonly string[], names: Record<string, string>) {
  for (const key of keys) {
    const custom = names[key];
    if (!custom) continue;
    const clash = keys.find((otherKey) => otherKey !== key && otherKey.toLowerCase() === custom.toLowerCase());
    if (clash) throw new Error(`"${custom}" is already the name of another ${kind}. Pick a different name.`);
  }
  const seen = new Map<string, string>();
  for (const key of keys) {
    const shown = (names[key] ?? key).toLowerCase();
    const other = seen.get(shown);
    if (other !== undefined) {
      throw new Error(kind === "column" ? `Two columns can't both be called "${names[key] ?? key}".` : `Two reasons can't both be called "${names[key] ?? key}".`);
    }
    seen.set(shown, key);
  }
}

// Checks what the owner typed in Settings. Throws a short, readable error.
export function validateStageNames(raw: unknown): StageNames {
  const source = raw && typeof raw === "object" ? (raw as Record<string, Record<string, Record<string, unknown>>>) : {};
  for (const pipeline of PIPELINES) {
    for (const part of ["stages", "reasons"] as const) {
      const values = source[pipeline]?.[part];
      if (!values || typeof values !== "object") continue;
      for (const value of Object.values(values)) {
        const name = tidy(value);
        if (name.includes("\u2014")) throw new Error("Use a hyphen, not an em dash.");
        if (name.length > STAGE_NAME_MAX) throw new Error(`Keep each name to ${STAGE_NAME_MAX} characters.`);
      }
    }
  }
  const names = cleanStageNames(raw);
  for (const pipeline of PIPELINES) {
    checkList("column", STAGES[pipeline], names[pipeline].stages);
    checkList("reason", reasonsFor(pipeline), names[pipeline].reasons);
  }
  return names;
}

function pipelineOf(value: string): Pipeline {
  return value === "fractional" ? "fractional" : "job";
}

export function stageLabel(names: StageNames | null | undefined, pipeline: string, stage: string): string {
  return names?.[pipelineOf(pipeline)]?.stages[stage] || stage;
}

export function reasonLabel(names: StageNames | null | undefined, pipeline: string, reason: string): string {
  return names?.[pipelineOf(pipeline)]?.reasons[reason] || reason;
}

// For lists that mix both pipelines (Table on "All"). One name when both
// pipelines agree, otherwise both names.
export function stageLabelAny(names: StageNames | null | undefined, stage: string): string {
  const labels = [...new Set(PIPELINES.filter((pipeline) => (STAGES[pipeline] as readonly string[]).includes(stage)).map((pipeline) => stageLabel(names, pipeline, stage)))];
  return labels.length ? labels.join(" / ") : stage;
}

function keyFrom(keys: readonly string[], custom: Record<string, string>, input: string): string | null {
  const value = tidy(input);
  if (!value) return null;
  if (keys.includes(value)) return value;
  const lower = value.toLowerCase();
  const byName = keys.find((key) => custom[key]?.toLowerCase() === lower);
  if (byName) return byName;
  return keys.find((key) => key.toLowerCase() === lower) ?? null;
}

// Accepts the internal stage key or the custom name, any case.
export function stageKeyFrom(names: StageNames | null | undefined, pipeline: Pipeline, input: string): string | null {
  return keyFrom(STAGES[pipeline], names?.[pipeline]?.stages ?? {}, input);
}

export function reasonKeyFrom(names: StageNames | null | undefined, pipeline: Pipeline, input: string): string | null {
  return keyFrom(reasonsFor(pipeline), names?.[pipeline]?.reasons ?? {}, input);
}

// The field values a theme puts in the form, keyed by internal stage.
export function themeStageFields(id: StageThemeId): Record<Pipeline, Record<string, string>> {
  const theme = STAGE_THEMES.find((item) => item.id === id) ?? STAGE_THEMES[0];
  const out = { job: {}, fractional: {} } as Record<Pipeline, Record<string, string>>;
  for (const pipeline of PIPELINES) {
    STAGES[pipeline].forEach((stage, index) => {
      out[pipeline][stage] = theme.stages[pipeline][index] ?? stage;
    });
  }
  return out;
}

// Which theme the saved column names match, or "custom".
export function matchingTheme(names: StageNames): StageThemeId | "custom" {
  for (const theme of STAGE_THEMES) {
    const ok = PIPELINES.every((pipeline) => STAGES[pipeline].every((stage, index) => stageLabel(names, pipeline, stage) === theme.stages[pipeline][index]));
    if (ok) return theme.id;
  }
  return "custom";
}

// One line per pipeline for AI instructions: "Lead (shown as Possibilities), Applied, ...".
export function stageNameLines(names: StageNames | null | undefined, pipeline: Pipeline): { stages: string; reasons: string } {
  const show = (key: string, label: string) => (label === key ? key : `${label} (key ${key})`);
  return {
    stages: STAGES[pipeline].map((stage) => show(stage, stageLabel(names, pipeline, stage))).join(", "),
    reasons: reasonsFor(pipeline).map((reason) => show(reason, reasonLabel(names, pipeline, reason))).join(", "),
  };
}

// Settings form values: one text field per stage and per reason. Blank means
// the internal name.
export type StageNameFields = StageNames;

export function fieldsFromNames(names: StageNames): StageNameFields {
  const out: StageNameFields = { job: { stages: {}, reasons: {} }, fractional: { stages: {}, reasons: {} } };
  for (const pipeline of PIPELINES) {
    for (const stage of STAGES[pipeline]) out[pipeline].stages[stage] = names[pipeline].stages[stage] ?? "";
    for (const reason of reasonsFor(pipeline)) out[pipeline].reasons[reason] = names[pipeline].reasons[reason] ?? "";
  }
  return out;
}

// A theme fills the column fields of both pipelines. Reason fields stay as typed.
export function applyTheme(fields: StageNameFields, id: StageThemeId): StageNameFields {
  const theme = themeStageFields(id);
  return {
    job: { stages: { ...theme.job }, reasons: { ...fields.job.reasons } },
    fractional: { stages: { ...theme.fractional }, reasons: { ...fields.fractional.reasons } },
  };
}

// "Reset to Classic": every column and reason back to its internal name.
export function classicFields(): StageNameFields {
  return fieldsFromNames(CLASSIC_STAGE_NAMES);
}
