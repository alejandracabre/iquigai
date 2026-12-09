"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { DISMISSED_UPDATE_KEY, displayVersion, showUpdateBanner } from "@/lib/updates";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readDismissed(): string | null {
  try {
    return localStorage.getItem(DISMISSED_UPDATE_KEY);
  } catch {
    return null;
  }
}

// "Update available" on the board. Hidden for a version once dismissed.
export function UpdateBanner({ current, latest }: { current: string; latest: string }) {
  // On the server and before hydration, act as dismissed so the banner never flashes.
  const dismissed = useSyncExternalStore(subscribe, readDismissed, () => latest);
  if (!showUpdateBanner(current, latest, dismissed)) return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISSED_UPDATE_KEY, displayVersion(latest));
    } catch {}
    for (const listener of listeners) listener();
  }

  return (
    <div role="status" className="flex items-center justify-center gap-3 border-b border-line bg-card px-4 py-1.5 text-sm">
      <span>
        Update available: <strong>{displayVersion(latest)}</strong>
      </span>
      <Link href="/settings#updates" className="font-semibold text-accent hover:underline">
        How to update
      </Link>
      <button type="button" onClick={dismiss} aria-label="Dismiss this update" className="text-ink-muted hover:text-ink">
        ×
      </button>
    </div>
  );
}
