"use client";

import { useEffect } from "react";
import { MovePipelineControl } from "@/components/MovePipeline";
import type { BoardCard } from "@/lib/board";
import { displayCompany } from "@/lib/card-links";
import type { PipelineUndo } from "@/lib/pipeline-move";

// The move box (stage and label) opened from a board tile's stage dropdown.
export function MoveBoxDialog({
  card,
  onClose,
  onMoved,
}: {
  card: BoardCard;
  onClose: () => void;
  onMoved: (next: BoardCard, undo: PipelineUndo) => void;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-3 sm:items-center" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="move-box-title"
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-lg border border-line bg-raised p-4 shadow-paper"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id="move-box-title" className="text-lg font-semibold">
          {displayCompany(card).title}
        </h2>
        <MovePipelineControl card={card} hideButton open onOpenChange={(open) => (open ? undefined : onClose())} onMoved={onMoved} />
      </div>
    </div>
  );
}
