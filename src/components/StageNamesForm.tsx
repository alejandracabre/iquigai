"use client";

import { useState } from "react";
import { saveStageNames } from "@/app/actions/stage-names";
import { usePipelineLabels, useSecondPipeline } from "@/components/PipelineProvider";
import { useUnsavedChanges } from "@/components/SettingsNav";
import { PIPELINES, STAGES, type Pipeline } from "@/lib/constants";
import { errorText } from "@/lib/error-text";
import {
  STAGE_NAME_MAX,
  STAGE_THEMES,
  applyTheme,
  classicFields,
  cleanStageNames,
  fieldsFromNames,
  matchingTheme,
  reasonsFor,
  type StageNameFields,
  type StageNames,
  type StageThemeId,
} from "@/lib/stage-names";

const inputClass = "w-full rounded-lg border border-line bg-card px-3 py-2 text-sm";

// Settings > Pipelines: rename the columns and closing reasons. Display only.
export function StageNamesForm({ names }: { names: StageNames }) {
  const labels = usePipelineLabels();
  const second = useSecondPipeline();
  const [fields, setFields] = useState<StageNameFields>(() => fieldsFromNames(names));
  const [saved, setSaved] = useState(() => JSON.stringify(cleanStageNames(fields)));
  const [status, setStatus] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const current = cleanStageNames(fields);
  useUnsavedChanges(JSON.stringify(current) !== saved);
  const theme = matchingTheme(current);
  const shown = second ? PIPELINES : PIPELINES.filter((pipeline) => pipeline === "job");

  function edit(pipeline: Pipeline, part: "stages" | "reasons", key: string, value: string) {
    setStatus(null);
    setFields((prev) => ({ ...prev, [pipeline]: { ...prev[pipeline], [part]: { ...prev[pipeline][part], [key]: value } } }));
  }

  async function save() {
    setPending(true);
    setStatus(null);
    try {
      const next = await saveStageNames(current);
      setFields(fieldsFromNames(next));
      setSaved(JSON.stringify(next));
      setStatus("Saved.");
    } catch (caught) {
      setStatus(errorText(caught, "Couldn't save the column names."));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 border-t border-line px-3 py-3">
      <div>
        <h3 className="text-sm font-semibold">Column names</h3>
        <p className="text-sm text-ink-muted">Rename the columns and closing reasons. Only the words change: rules, follow-ups and metrics work the same. Leave a field blank to keep its usual name.</p>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-sm">
          Theme
          <select
            aria-label="Theme"
            className="rounded-lg border border-line bg-card px-3 py-2 text-sm"
            value={theme}
            onChange={(event) => {
              setStatus(null);
              setFields((prev) => applyTheme(prev, event.target.value as StageThemeId));
            }}
          >
            {STAGE_THEMES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
            {theme === "custom" ? <option value="custom">Custom</option> : null}
          </select>
        </label>
        <button
          type="button"
          className="cursor-pointer rounded-lg border border-line px-3 py-2 text-sm"
          onClick={() => {
            setStatus(null);
            setFields(classicFields());
          }}
        >
          Reset to Classic
        </button>
      </div>
      {shown.map((pipeline) => (
        <fieldset key={pipeline} className="flex flex-col gap-2 rounded-lg border border-line p-3">
          <legend className="px-1 text-sm font-semibold">{labels[pipeline]}</legend>
          <p className="text-xs text-ink-muted">Columns</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {STAGES[pipeline].map((stage) => (
              <NameField key={stage} pipeline={labels[pipeline]} original={stage} value={fields[pipeline].stages[stage] ?? ""} onChange={(value) => edit(pipeline, "stages", stage, value)} />
            ))}
          </div>
          <p className="mt-1 text-xs text-ink-muted">{pipeline === "job" ? "Closing reasons" : "Lost reasons"}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {reasonsFor(pipeline).map((reason) => (
              <NameField key={reason} pipeline={labels[pipeline]} original={reason} value={fields[pipeline].reasons[reason] ?? ""} onChange={(value) => edit(pipeline, "reasons", reason, value)} />
            ))}
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        disabled={pending}
        className="w-fit cursor-pointer rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-on-accent disabled:opacity-60"
        onClick={() => void save()}
      >
        Save column names
      </button>
      {status ? <p className="text-sm text-ink-muted">{status}</p> : null}
    </div>
  );
}

function NameField({ pipeline, original, value, onChange }: { pipeline: string; original: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-ink-muted">
      {original}
      <input
        aria-label={`${pipeline}: name for ${original}`}
        className={inputClass}
        value={value}
        placeholder={original}
        maxLength={STAGE_NAME_MAX}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
