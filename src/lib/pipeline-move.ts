import { pipelineLabels, STAGES, type Pipeline } from "@/lib/constants";
import { FRACTIONAL_CLOSED_STEPS, FRACTIONAL_PROGRESS_STEPS, OFFER_STEPS, PROGRESS_STEPS } from "@/lib/steps";

export type PipelineUndo = {
  id: string;
  touchId: string;
  pipeline: Pipeline;
  stage: string;
  step: string | null;
  stageEnteredAt: string;
};

export function otherPipeline(pipeline: Pipeline): Pipeline {
  return pipeline === "job" ? "fractional" : "job";
}

export function moveButtonLabel(pipeline: Pipeline, labels = pipelineLabels()): string {
  return pipeline === "job" ? `Move to ${labels.fractional}` : `Move to ${labels.job}`;
}

// Value of the last option in a stage dropdown. Picking it opens the move box.
export const MOVE_OPTION = "__move";

// Label of that option, for example "Move to Freelance & consulting...".
export function moveMenuLabel(pipeline: Pipeline, labels = pipelineLabels()): string {
  return `${moveButtonLabel(pipeline, labels)}...`;
}

export type StageMenuItem = { value: string; label: string };

// Options of a stage dropdown: the columns, then the move option when the
// second pipeline is on.
export function stageMenu(
  pipeline: Pipeline,
  stages: readonly string[],
  second: boolean,
  labels = pipelineLabels(),
  stageName: (stage: string) => string = (stage) => stage,
): StageMenuItem[] {
  const items = stages.map((stage) => ({ value: stage, label: stageName(stage) }));
  if (second) items.push({ value: MOVE_OPTION, label: moveMenuLabel(pipeline, labels) });
  return items;
}

// "Save and move": save the card, then open the move box only if the save
// worked. Returns whether it saved.
export async function saveThenMove(save: () => Promise<boolean>, openMove: () => void): Promise<boolean> {
  const saved = await save();
  if (saved) openMove();
  return saved;
}

export function moveDestinationLabel(pipeline: Pipeline, labels = pipelineLabels()): string {
  return labels[pipeline];
}

export function moveTouchSummary(from: Pipeline, labels = pipelineLabels()): string {
  const other = from === "job" ? "fractional" : "job";
  return `Moved from ${labels[from]} to ${labels[other]}`;
}

export function isMoveTouch(summary: string): boolean {
  return summary.startsWith("Moved from ");
}

export function suggestPipelineMove(
  from: Pipeline,
  stage: string,
): { pipeline: Pipeline; stage: string; step: string | null } {
  const pipeline = otherPipeline(from);
  if (from === "job") {
    if (stage === "Applied") return { pipeline, stage: "Contacted", step: null };
    if (stage === "In progress") return { pipeline, stage: "In progress", step: "Intro call" };
    if (stage === "Offer") return { pipeline, stage: "In progress", step: "Fee negotiation" };
    if (stage === "Discarded") return { pipeline, stage: "Lost", step: null };
    return { pipeline, stage: "Lead", step: null };
  }
  if (stage === "Contacted") return { pipeline, stage: "Applied", step: null };
  if (stage === "In progress") return { pipeline, stage: "In progress", step: "Screening" };
  if (stage === "Closed") return { pipeline, stage: "Offer", step: null };
  if (stage === "Lost") return { pipeline, stage: "Discarded", step: null };
  return { pipeline, stage: "Lead", step: null };
}

export function columnsFor(pipeline: Pipeline): readonly string[] {
  return STAGES[pipeline];
}

export function stepChoices(pipeline: Pipeline, stage: string): readonly string[] {
  if (pipeline === "job" && stage === "In progress") return PROGRESS_STEPS;
  if (pipeline === "job" && stage === "Offer") return OFFER_STEPS;
  if (pipeline === "fractional" && stage === "In progress") return FRACTIONAL_PROGRESS_STEPS;
  if (pipeline === "fractional" && stage === "Closed") return FRACTIONAL_CLOSED_STEPS;
  return [];
}

export function moveStep(pipeline: Pipeline, stage: string, step: string | null | undefined): string | null {
  const choices = stepChoices(pipeline, stage);
  if (!choices.length) return null;
  const value = step?.trim() ?? "";
  if (!value) return null;
  if (!(choices as readonly string[]).includes(value)) {
    throw new Error("That label does not belong to this column");
  }
  return value;
}
