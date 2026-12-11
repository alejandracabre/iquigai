"use client";

import { useState, useTransition } from "react";
import { saveShowCompanyFit } from "@/app/actions/scores";
import { errorText } from "@/lib/error-text";
import { SCORE_HELP } from "@/lib/scores";

// The three scores in one line each, plus the Company fit switch.
export function ScoresExplained({ showCompanyFit }: { showCompanyFit: boolean }) {
  const [show, setShow] = useState(showCompanyFit);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function change(next: boolean) {
    setShow(next);
    setError(null);
    startTransition(async () => {
      try {
        // The action revalidates the layout, so the page picks up the change.
        await saveShowCompanyFit(next);
      } catch (caught) {
        setShow(!next);
        setError(errorText(caught, "Couldn't save that."));
      }
    });
  }

  return (
    <div className="mb-4 rounded-lg border border-line px-3 py-2 text-sm">
      <h3 className="font-semibold">Scores</h3>
      <ul className="mt-1 flex flex-col gap-1 text-ink-muted">
        <li>{SCORE_HELP.match}</li>
        <li>{SCORE_HELP.lead}</li>
        <li>{SCORE_HELP.fit}</li>
      </ul>
      <label className="mt-2 flex w-fit cursor-pointer items-center gap-2">
        <input type="checkbox" checked={show} disabled={pending} onChange={(event) => change(event.target.checked)} />
        Show Company fit
      </label>
      <p className="mt-1 text-xs text-ink-muted">When off, Company fit is hidden from cards, sorting and the table. The scores stay saved.</p>
      {error ? <p className="mt-1 text-sm text-accent-warm">{error}</p> : null}
    </div>
  );
}
