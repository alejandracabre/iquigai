"use client";

import { useState } from "react";
import { saveScoringFilter } from "@/app/actions/match";
import { errorText } from "@/lib/error-text";
import { useUnsavedChanges } from "@/components/SettingsNav";

export function ScoringFilterForm({ titles, places }: { titles: string; places: string }) {
  const [titleText, setTitleText] = useState(titles);
  const [placeText, setPlaceText] = useState(places);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [baseline, setBaseline] = useState({ titles, places });
  useUnsavedChanges(titleText !== baseline.titles || placeText !== baseline.places);

  async function save() {
    setPending(true);
    setError(null);
    setSaved(false);
    try {
      await saveScoringFilter(titleText, placeText);
      setBaseline({ titles: titleText, places: placeText });
      setSaved(true);
    } catch (caught) {
      setError(errorText(caught, "Couldn't save the filter."));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 px-3 py-3 text-sm">
      {!titles.trim() && !places.trim() ? (
        <p>Add the titles and places you want. Until then, every product role counts, wherever it is.</p>
      ) : null}
      <p className="text-ink-muted">A role is scored when the title matches a line here, and it is remote, hybrid, in one of the places, or it never says where. Onsite roles outside those places are skipped.</p>
      <label className="flex flex-col gap-1">
        <span>Titles</span>
        <textarea aria-label="Score titles" value={titleText} rows={8} onChange={(event) => { setTitleText(event.target.value); setSaved(false); }} className="rounded-lg border border-line bg-card px-2 py-2" />
      </label>
      <label className="flex flex-col gap-1">
        <span>Places</span>
        <textarea aria-label="Score places" value={placeText} rows={4} onChange={(event) => { setPlaceText(event.target.value); setSaved(false); }} className="rounded-lg border border-line bg-card px-2 py-2" />
      </label>
      <div className="flex items-center gap-3">
        <button type="button" disabled={pending} className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-on-accent disabled:opacity-60" onClick={() => void save()}>
          {pending ? "Saving..." : "Save"}
        </button>
        {saved ? <span className="text-ink-muted">Saved</span> : null}
        {error ? <span className="text-accent-warm">{error}</span> : null}
      </div>
    </div>
  );
}
