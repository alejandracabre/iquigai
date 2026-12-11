"use client";

import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  createUnsavedStore,
  FOLDED_GROUPS_KEY,
  groupBadge,
  isGroupOpen,
  leaveQuestion,
  NAMED_GROUPS,
  parseFoldedGroups,
  toggleFoldedGroup,
  type NamedGroup,
  optionLabel,
  resolveSection,
  SETTINGS_GROUPS,
  SETTINGS_SECTIONS,
  sectionFromHref,
  switchDecision,
  type SectionBadge,
  type SettingsSectionId,
} from "@/lib/settings-nav";

// One store for the page. Forms in the shown section write to it.
export const unsavedSettings = createUnsavedStore();

const SectionContext = createContext<SettingsSectionId | null>(null);

// A form calls this with its unsaved state. Outside Settings it does nothing.
export function useUnsavedChanges(dirty: boolean) {
  const section = useContext(SectionContext);
  const key = useId();
  useEffect(() => {
    if (!section) return;
    unsavedSettings.set(section, key, dirty);
    return () => unsavedSettings.set(section, key, false);
  }, [section, key, dirty]);
}

// Folded menu groups live in localStorage. The server render shows every group open.
const foldListeners = new Set<() => void>();

function subscribeFolded(callback: () => void) {
  foldListeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    foldListeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function readFolded(): string {
  try {
    return window.localStorage.getItem(FOLDED_GROUPS_KEY) ?? "";
  } catch {
    return "";
  }
}

function writeFolded(groups: NamedGroup[]) {
  try {
    window.localStorage.setItem(FOLDED_GROUPS_KEY, JSON.stringify(groups));
  } catch {
    // Private mode: folding still works until the page reloads.
  }
  foldListeners.forEach((callback) => callback());
}

export type SettingsSectionView = {
  id: SettingsSectionId;
  content: ReactNode;
};

export function SettingsNav({
  sections,
  badges,
  fallback,
  notice,
}: {
  sections: SettingsSectionView[];
  badges: Partial<Record<SettingsSectionId, SectionBadge>>;
  fallback: SettingsSectionId;
  notice?: ReactNode;
}) {
  const [active, setActive] = useState<SettingsSectionId>(fallback);
  const activeRef = useRef(active);
  const contentRef = useRef<HTMLDivElement>(null);

  const show = useCallback((id: SettingsSectionId) => {
    unsavedSettings.clear(activeRef.current);
    activeRef.current = id;
    setActive(id);
    const top = contentRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) window.scrollTo({ top: window.scrollY + top - 16 });
  }, []);

  // Clicks in the menu, the dropdown and links on this page.
  const go = useCallback(
    (id: SettingsSectionId) => {
      const decision = switchDecision(activeRef.current, id, unsavedSettings);
      if (decision === "stay") return;
      if (decision === "ask" && !window.confirm(leaveQuestion(activeRef.current))) return;
      window.history.pushState(window.history.state, "", `#${id}`);
      show(id);
    },
    [show],
  );

  // The hash on first load, and the back and forward buttons.
  useEffect(() => {
    const first = resolveSection(window.location.hash);
    if (first) {
      if (`#${first}` !== window.location.hash) window.history.replaceState(window.history.state, "", `#${first}`);
      if (first !== activeRef.current) {
        activeRef.current = first;
        setActive(first);
      }
    }
    function onPop() {
      const id = resolveSection(window.location.hash) ?? fallback;
      const from = activeRef.current;
      const decision = switchDecision(from, id, unsavedSettings);
      if (decision === "stay") return;
      if (decision === "ask" && !window.confirm(leaveQuestion(from))) {
        window.history.pushState(window.history.state, "", `#${from}`);
        return;
      }
      show(id);
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [fallback, show]);

  // Links like the header pills point at /settings#ai-connections while you are already here.
  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || (anchor.target && anchor.target !== "_self")) return;
      const id = sectionFromHref(anchor.href, window.location.href);
      if (!id) return;
      event.preventDefault();
      go(id);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [go]);

  const foldedRaw = useSyncExternalStore(subscribeFolded, readFolded, () => "");
  const folded = useMemo(() => parseFoldedGroups(foldedRaw), [foldedRaw]);

  const current = sections.find((section) => section.id === active) ?? sections[0];
  const meta = SETTINGS_SECTIONS.find((section) => section.id === current?.id);

  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-start md:gap-6">
      <nav aria-label="Settings sections" className="hidden w-52 shrink-0 md:sticky md:top-4 md:block">
        <div className="flex flex-col gap-3">
          {NAMED_GROUPS.map((group) => (
            <SettingsMenuGroup
              key={group}
              group={group}
              open={isGroupOpen(folded, group, active)}
              active={active}
              badges={badges}
              onToggle={() => writeFolded(toggleFoldedGroup(folded, group))}
            />
          ))}
          <ul className="flex flex-col border-t border-line pt-3">
            {SETTINGS_SECTIONS.filter((section) => section.group === "").map((section) => (
              <MenuItem key={section.id} id={section.id} title={section.title} selected={section.id === active} badge={badges[section.id]} />
            ))}
          </ul>
        </div>
      </nav>

      <label className="flex items-center gap-2 text-sm md:hidden">
        <span className="font-semibold">Section:</span>
        <select
          aria-label="Settings section"
          value={active}
          className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-card px-2 text-sm"
          onChange={(event) => {
            const id = resolveSection(event.target.value);
            if (id) go(id);
          }}
        >
          {SETTINGS_GROUPS.map((group) => {
            const options = SETTINGS_SECTIONS.filter((section) => section.group === group).map((section) => (
              <option key={section.id} value={section.id}>
                {optionLabel(section.title, badges[section.id])}
              </option>
            ));
            return group ? (
              <optgroup key={group} label={group}>
                {options}
              </optgroup>
            ) : (
              options
            );
          })}
        </select>
      </label>

      <div ref={contentRef} className="flex min-w-0 flex-1 flex-col gap-2">
        {notice}
        {current && meta ? (
          <section aria-labelledby={`settings-${current.id}-title`} className="rounded-lg border border-line bg-card">
            <h2 id={`settings-${current.id}-title`} className="flex h-11 items-center border-b border-line px-3 text-base font-semibold">
              {meta.title}
            </h2>
            <SectionContext.Provider value={current.id}>{current.content}</SectionContext.Provider>
          </section>
        ) : null}
      </div>
    </div>
  );
}

// One group in the desktop menu. The title is a button that folds or opens it.
export function SettingsMenuGroup({
  group,
  open,
  active,
  badges,
  onToggle,
}: {
  group: NamedGroup;
  open: boolean;
  active: SettingsSectionId;
  badges: Partial<Record<SettingsSectionId, SectionBadge>>;
  onToggle: () => void;
}) {
  const listId = `settings-group-${group.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  const items = SETTINGS_SECTIONS.filter((section) => section.group === group);
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        className="flex h-8 w-full cursor-pointer items-center gap-1.5 rounded-md px-1 text-left text-[0.9375rem] font-bold text-ink hover:bg-card"
        onClick={onToggle}
      >
        <svg
          aria-hidden="true"
          width="12"
          height="12"
          viewBox="0 0 12 12"
          className={`shrink-0 text-ink-muted transition-transform ${open ? "rotate-90" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4.5 2.5 8 6l-3.5 3.5" />
        </svg>
        <span className="min-w-0 flex-1 truncate">{group}</span>
        {open ? null : <Badge badge={groupBadge(group, badges) ?? undefined} />}
      </button>
      <ul id={listId} hidden={!open} className="mt-0.5 flex flex-col pl-4">
        {items.map((section) => (
          <MenuItem key={section.id} id={section.id} title={section.title} selected={section.id === active} badge={badges[section.id]} />
        ))}
      </ul>
    </div>
  );
}

function MenuItem({ id, title, selected, badge }: { id: SettingsSectionId; title: string; selected: boolean; badge: SectionBadge | undefined }) {
  return (
    <li>
      <a
        href={`#${id}`}
        aria-current={selected ? "page" : undefined}
        className={`flex h-8 items-center gap-2 rounded-md px-2 text-sm ${
          selected ? "bg-card font-semibold text-ink shadow-[inset_2px_0_0_var(--accent)]" : "text-ink-muted hover:bg-card hover:text-ink"
        }`}
      >
        <span className="min-w-0 flex-1 truncate">{title}</span>
        <Badge badge={badge} />
      </a>
    </li>
  );
}

function Badge({ badge }: { badge: SectionBadge | undefined }) {
  if (!badge) return null;
  return (
    <span className="flex shrink-0 items-center gap-1">
      {badge.label ? (
        <span className={`text-xs ${badge.dot ? "font-semibold text-accent-warm" : "text-ink-muted"}`}>{badge.label}</span>
      ) : null}
      {badge.dot ? <span aria-label="Needs attention" role="img" className="inline-block h-2 w-2 rounded-full bg-accent-warm" /> : null}
    </span>
  );
}
