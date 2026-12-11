"use client";

import { useState } from "react";
import { saveMasterCv, tidyMasterCv } from "@/app/actions/match";
import { CV_ERRORS, extractCvText, MAX_CV_BYTES } from "@/lib/cv-extract";
import { errorText } from "@/lib/error-text";
import { useUnsavedChanges } from "@/components/SettingsNav";

export const REPLACE_CV_QUESTION = "Replace your current Master CV with the text from this file? Nothing is saved until you click Save.";

export function MasterCvForm({ initial, aiReady }: { initial: string; aiReady: boolean }) {
  const [text, setText] = useState(initial);
  const [savedText, setSavedText] = useState(initial);
  const [busy, setBusy] = useState<"save" | "read" | "tidy" | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const unsaved = text !== savedText;
  useUnsavedChanges(unsaved);

  async function onFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setError(null);
    setNote(null);
    if (file.size > MAX_CV_BYTES) {
      setError(CV_ERRORS.tooBig);
      return;
    }
    setBusy("read");
    try {
      const result = await extractCvText(new Uint8Array(await file.arrayBuffer()), file.name);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (text.trim() && !window.confirm(REPLACE_CV_QUESTION)) return;
      setText(result.text);
      setNote(`Read ${file.name}. Review the text, then click Save.`);
    } catch (caught) {
      setError(errorText(caught, "Couldn't read that file. Paste your CV instead."));
    } finally {
      setBusy(null);
    }
  }

  async function tidy() {
    setBusy("tidy");
    setError(null);
    setNote(null);
    try {
      setText(await tidyMasterCv(text));
      setNote("Tidied. Check every [confirm: ...] mark, then click Save.");
    } catch (caught) {
      setError(errorText(caught, "Couldn't tidy the CV."));
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    setBusy("save");
    setError(null);
    setNote(null);
    try {
      await saveMasterCv(text);
      setSavedText(text);
      setNote("Saved");
    } catch (caught) {
      setError(errorText(caught, "Couldn't save the Master CV."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-2 px-3 py-3 text-sm">
      {!savedText.trim() && !text.trim() ? <p>Add your Master CV. Your AI reads it to score roles and write drafts.</p> : null}
      <p className="text-ink-muted">
        Your complete CV, not the polished one. Everything you&apos;ve done, your must-haves and your deal breakers, with no length limit. Your AI reads
        it before scoring a role, drafting a message, or tailoring a CV for each role. For your AI only. Never apply with it.
      </p>
      <textarea aria-label="Master CV" value={text} rows={12} onChange={(event) => setText(event.target.value)} className="rounded-lg border border-line bg-card px-2 py-2" />
      <div className="flex flex-wrap items-center gap-2">
        <label className="cursor-pointer rounded-lg border border-line px-3 py-1.5 font-semibold">
          {busy === "read" ? "Reading..." : "Upload a PDF"}
          <input
            aria-label="Upload a PDF or Word file"
            type="file"
            accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="sr-only"
            disabled={busy !== null}
            onChange={(event) => void onFile(event.currentTarget)}
          />
        </label>
        {aiReady ? (
          <button
            type="button"
            disabled={busy !== null || text.trim().length < 40}
            className="cursor-pointer rounded-lg border border-line px-3 py-1.5 font-semibold disabled:opacity-60"
            onClick={() => void tidy()}
          >
            {busy === "tidy" ? "Tidying..." : "Tidy with AI"}
          </button>
        ) : null}
        <button
          type="button"
          disabled={busy !== null || !unsaved}
          className="cursor-pointer rounded-lg bg-accent px-3 py-1.5 font-semibold text-on-accent disabled:opacity-60"
          onClick={() => void save()}
        >
          {busy === "save" ? "Saving..." : "Save"}
        </button>
        {unsaved ? <span className="text-ink-muted">Not saved yet</span> : null}
      </div>
      <p className="text-ink-muted">PDF, .docx, .txt or .md, up to 5 MB. The file stays on your device. Only the text you save is kept.</p>
      {note ? <p className="text-ink-muted">{note}</p> : null}
      {error ? <p className="text-accent-warm">{error}</p> : null}
    </div>
  );
}
