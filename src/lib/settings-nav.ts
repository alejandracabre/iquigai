// Settings shows one section at a time. The left menu (a dropdown on a phone)
// picks the section, and the URL hash names it: /crm/settings#updates.

export const SETTINGS_GROUPS = ["Start", "About you", "Your process", "Alerts and data", ""] as const;
export type SettingsGroup = (typeof SETTINGS_GROUPS)[number];

export const SETTINGS_SECTIONS = [
  { id: "general", title: "General", group: "Start" },
  { id: "updates", title: "Updates", group: "Start" },
  { id: "ai-connections", title: "AI connections", group: "Start" },
  { id: "ai-spending", title: "AI spending", group: "Start" },
  { id: "master-cv", title: "Master CV", group: "About you" },
  { id: "lead-preferences", title: "Lead preferences", group: "About you" },
  { id: "scoring-filter", title: "Scoring filter", group: "About you" },
  { id: "pipelines", title: "Pipelines", group: "Your process" },
  { id: "process-steps", title: "Process steps", group: "Your process" },
  { id: "follow-up-rules", title: "Follow-up rules", group: "Your process" },
  { id: "notifications", title: "Notifications", group: "Alerts and data" },
  { id: "connections", title: "Connections", group: "Alerts and data" },
  { id: "data", title: "Data", group: "Alerts and data" },
  { id: "about", title: "About", group: "" },
] as const satisfies readonly { id: string; title: string; group: SettingsGroup }[];

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]["id"];

// Old hashes from the long page, and other names people may type, still open the right section.
const ALIASES: Record<string, SettingsSectionId> = {
  mcp: "ai-connections",
  ai: "ai-spending",
  cv: "master-cv",
  leads: "lead-preferences",
  scoring: "scoring-filter",
  process: "process-steps",
  rules: "follow-up-rules",
  google: "connections",
  backup: "data",
};

export function isSectionId(value: string): value is SettingsSectionId {
  return SETTINGS_SECTIONS.some((section) => section.id === value);
}

// "#mcp", "mcp" or "#ai-connections" give "ai-connections". Unknown hashes give null.
export function resolveSection(hash: string | null | undefined): SettingsSectionId | null {
  const key = decodeURIComponent((hash ?? "").replace(/^#/, "")).trim().toLowerCase();
  if (!key) return null;
  if (isSectionId(key)) return key;
  return ALIASES[key] ?? null;
}

export function sectionTitle(id: SettingsSectionId): string {
  return SETTINGS_SECTIONS.find((section) => section.id === id)?.title ?? id;
}

// With no hash: Google's OAuth return opens Connections, an available update opens Updates, otherwise General.
export function defaultSection(input: { updateAvailable: boolean; googleNotice?: boolean }): SettingsSectionId {
  if (input.googleNotice) return "connections";
  return input.updateAvailable ? "updates" : "general";
}

// Which section a link points at, when it stays on the Settings page. Null for any other link.
export function sectionFromHref(href: string, currentUrl: string): SettingsSectionId | null {
  let target: URL;
  let current: URL;
  try {
    current = new URL(currentUrl);
    target = new URL(href, current);
  } catch {
    return null;
  }
  if (target.origin !== current.origin || target.pathname !== current.pathname || target.search !== current.search) return null;
  return resolveSection(target.hash);
}

export type SectionBadge = { dot: boolean; label: string | null };

// Menu marks: a dot asks for attention, a label says why.
export function sectionBadges(input: {
  updateAvailable: boolean;
  reconnectAi: boolean;
  masterCvSet: boolean;
  leadRulesSet: boolean;
  scoringFilterSet: boolean;
}): Partial<Record<SettingsSectionId, SectionBadge>> {
  const badges: Partial<Record<SettingsSectionId, SectionBadge>> = {};
  if (input.updateAvailable) badges.updates = { dot: true, label: "New" };
  if (input.updateAvailable && input.reconnectAi) badges["ai-connections"] = { dot: true, label: null };
  if (!input.masterCvSet) badges["master-cv"] = { dot: false, label: "Not set" };
  if (!input.leadRulesSet) badges["lead-preferences"] = { dot: false, label: "Not set" };
  if (!input.scoringFilterSet) badges["scoring-filter"] = { dot: false, label: "Not set" };
  return badges;
}

// Text for the phone dropdown, where a dot cannot sit next to the name.
export function optionLabel(title: string, badge: SectionBadge | null | undefined): string {
  if (!badge) return title;
  if (badge.label) return `${title} (${badge.label})`;
  return badge.dot ? `${title} ●` : title;
}

// Menu groups can fold. Folded groups are remembered in the browser.
export const FOLDED_GROUPS_KEY = "ale-crm-settings-folded";
export type NamedGroup = Exclude<SettingsGroup, "">;
export const NAMED_GROUPS = SETTINGS_GROUPS.filter((group): group is NamedGroup => group !== "");

export function sectionGroup(id: SettingsSectionId): SettingsGroup {
  return SETTINGS_SECTIONS.find((section) => section.id === id)?.group ?? "";
}

// Reads the stored list and keeps only known group names.
export function parseFoldedGroups(raw: string | null | undefined): NamedGroup[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return NAMED_GROUPS.filter((group) => value.includes(group));
  } catch {
    return [];
  }
}

export function toggleFoldedGroup(folded: readonly NamedGroup[], group: NamedGroup): NamedGroup[] {
  return folded.includes(group) ? folded.filter((item) => item !== group) : NAMED_GROUPS.filter((item) => item === group || folded.includes(item));
}

// The group holding the current section is always open.
export function isGroupOpen(folded: readonly NamedGroup[], group: NamedGroup, active: SettingsSectionId): boolean {
  return sectionGroup(active) === group || !folded.includes(group);
}

// The mark a folded group shows on its title: a dot if any section has one,
// and the first label, so "New" or "Not set" is not hidden by the fold.
export function groupBadge(group: NamedGroup, badges: Partial<Record<SettingsSectionId, SectionBadge>>): SectionBadge | null {
  const marks = SETTINGS_SECTIONS.filter((section) => section.group === group)
    .map((section) => badges[section.id])
    .filter((badge): badge is SectionBadge => Boolean(badge && (badge.dot || badge.label)));
  if (!marks.length) return null;
  const dot = marks.some((badge) => badge.dot);
  const label = (marks.find((badge) => badge.dot && badge.label) ?? marks.find((badge) => badge.label))?.label ?? null;
  return { dot, label };
}

export function leaveQuestion(id: SettingsSectionId): string {
  return `${sectionTitle(id)} has unsaved changes. Leave without saving?`;
}

// Forms in a section report unsaved edits here. Switching sections asks first.
export type UnsavedStore = {
  set(section: string, key: string, dirty: boolean): void;
  isDirty(section: string): boolean;
  clear(section: string): void;
};

export function createUnsavedStore(): UnsavedStore {
  const dirty = new Map<string, Set<string>>();
  return {
    set(section, key, value) {
      const keys = dirty.get(section) ?? new Set<string>();
      if (value) keys.add(key);
      else keys.delete(key);
      if (keys.size) dirty.set(section, keys);
      else dirty.delete(section);
    },
    isDirty(section) {
      return (dirty.get(section)?.size ?? 0) > 0;
    },
    clear(section) {
      dirty.delete(section);
    },
  };
}

// Decides a switch. "ask" means confirm with leaveQuestion first.
export function switchDecision(from: SettingsSectionId, to: SettingsSectionId, store: UnsavedStore): "stay" | "go" | "ask" {
  if (from === to) return "stay";
  return store.isDirty(from) ? "ask" : "go";
}

export type FieldLike = {
  type?: string;
  value?: string;
  defaultValue?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  options?: ArrayLike<{ selected: boolean; defaultSelected: boolean }>;
};

// For forms that use defaultValue: true when a field differs from what was loaded or last saved.
export function fieldsDirty(fields: ArrayLike<FieldLike>): boolean {
  for (const field of Array.from(fields)) {
    const type = field.type ?? "";
    if (type === "submit" || type === "button" || type === "file" || type === "hidden") continue;
    if (type === "checkbox" || type === "radio") {
      if (field.checked !== field.defaultChecked) return true;
    } else if (type.startsWith("select")) {
      if (Array.from(field.options ?? []).some((option) => option.selected !== option.defaultSelected)) return true;
    } else if (field.value !== field.defaultValue) {
      return true;
    }
  }
  return false;
}

// After a save, the current values become the new baseline.
export function markFieldsSaved(fields: ArrayLike<FieldLike>): void {
  for (const field of Array.from(fields)) {
    const type = field.type ?? "";
    if (type === "checkbox" || type === "radio") field.defaultChecked = field.checked;
    else if (type.startsWith("select")) for (const option of Array.from(field.options ?? [])) option.defaultSelected = option.selected;
    else if (type !== "file" && "value" in field) field.defaultValue = field.value;
  }
}
