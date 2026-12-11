"use client";

import { usePipelineLabels, useSecondPipeline, useStageNames } from "@/components/PipelineProvider";
import type { Pipeline } from "@/lib/constants";
import { moveButtonLabel, stageMenu } from "@/lib/pipeline-move";

// The options of a stage dropdown. Ends with "Move to <other pipeline>..."
// when the second pipeline is on and the caller can open the move box.
export function StageOptions({ pipeline, stages, canMove = true }: { pipeline: Pipeline; stages: readonly string[]; canMove?: boolean }) {
  const labels = usePipelineLabels();
  const names = useStageNames();
  const second = useSecondPipeline();
  return (
    <>
      {stageMenu(pipeline, stages, second && canMove, labels, (stage) => names.stage(pipeline, stage)).map((item) => (
        <option key={item.value} value={item.value}>
          {item.label}
        </option>
      ))}
    </>
  );
}

// "Move to <other pipeline>" in the card window header, styled like Enrich.
export function MovePipelineButton({ pipeline, onClick }: { pipeline: Pipeline; onClick: () => void }) {
  const labels = usePipelineLabels();
  const second = useSecondPipeline();
  if (!second) return null;
  return (
    <button type="button" className="cursor-pointer rounded-full border border-line px-3 py-1.5 text-sm" onClick={onClick}>
      {moveButtonLabel(pipeline, labels)}
    </button>
  );
}

const primaryButton = "cursor-pointer rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-on-accent disabled:opacity-60";
const plainButton = "cursor-pointer rounded-lg border border-line px-3 py-1.5 text-sm disabled:opacity-60";

// Asked when the card window has unsaved edits. Before a pipeline move it
// offers "Save and move" first. Before closing it stays Discard or Keep editing.
export function DiscardDialog({
  intent,
  saving = false,
  onSaveAndMove,
  onDiscard,
  onCancel,
}: {
  intent: "close" | "move";
  saving?: boolean;
  onSaveAndMove: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}) {
  const move = intent === "move";
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-scrim">
      <div role="alertdialog" aria-modal="true" aria-labelledby="discard-title" className="w-72 rounded-[12px] bg-raised p-4 shadow-paper">
        <p id="discard-title" className="text-sm font-semibold">
          {move ? "Save your changes before moving?" : "Discard changes?"}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {move ? (
            <button type="button" disabled={saving} className={primaryButton} onClick={onSaveAndMove}>
              {saving ? "Saving..." : "Save and move"}
            </button>
          ) : null}
          <button type="button" disabled={saving} className={move ? plainButton : primaryButton} onClick={onDiscard}>
            Discard
          </button>
          <button type="button" disabled={saving} className={plainButton} onClick={onCancel}>
            {move ? "Cancel" : "Keep editing"}
          </button>
        </div>
      </div>
    </div>
  );
}
