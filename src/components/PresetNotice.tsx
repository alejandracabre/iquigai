"use client";

import Link from "next/link";
import { useState } from "react";
import { clearPresetDefaults, keepPresetDefaults } from "@/app/actions/lead-rules";
import { errorText } from "@/lib/error-text";
import { PRESET_NOTICE_TEXT } from "@/lib/preset-notice";

export function PresetNotice() {
  const [pending, setPending] = useState<"clear" | "keep" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function run(kind: "clear" | "keep") {
    setPending(kind);
    setError(null);
    try {
      await (kind === "clear" ? clearPresetDefaults() : keepPresetDefaults());
      setDone(true);
    } catch (caught) {
      setError(errorText(caught, "Couldn't save that."));
    } finally {
      setPending(null);
    }
  }

  if (done) return null;
  return (
    <div role="status" className="flex flex-col gap-2 rounded-xl border border-line bg-card px-4 py-3 text-sm">
      <p>{PRESET_NOTICE_TEXT}</p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={pending !== null}
          className="cursor-pointer rounded-lg bg-accent px-3 py-1.5 font-semibold text-on-accent disabled:opacity-60"
          onClick={() => void run("clear")}
        >
          {pending === "clear" ? "Clearing..." : "Clear"}
        </button>
        <button
          type="button"
          disabled={pending !== null}
          className="cursor-pointer rounded-lg border border-line px-3 py-1.5 font-semibold disabled:opacity-60"
          onClick={() => void run("keep")}
        >
          {pending === "keep" ? "Saving..." : "Keep"}
        </button>
        <Link href="/settings#lead-preferences" className="font-semibold text-accent hover:underline">
          See Lead preferences
        </Link>
        {error ? <span className="text-accent-warm">{error}</span> : null}
      </div>
    </div>
  );
}
