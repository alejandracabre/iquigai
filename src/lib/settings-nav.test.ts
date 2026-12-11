import assert from "node:assert/strict";
import test from "node:test";
import {
  createUnsavedStore,
  defaultSection,
  fieldsDirty,
  groupBadge,
  isGroupOpen,
  NAMED_GROUPS,
  parseFoldedGroups,
  toggleFoldedGroup,
  leaveQuestion,
  markFieldsSaved,
  optionLabel,
  resolveSection,
  sectionBadges,
  sectionFromHref,
  SETTINGS_SECTIONS,
  switchDecision,
} from "./settings-nav";

test("menu lists every section in the agreed groups and order", () => {
  assert.deepEqual(
    SETTINGS_SECTIONS.map((section) => `${section.group}/${section.title}`),
    [
      "Start/General",
      "Start/Updates",
      "Start/AI connections",
      "Start/AI spending",
      "About you/Master CV",
      "About you/Lead preferences",
      "About you/Scoring filter",
      "Your process/Pipelines",
      "Your process/Process steps",
      "Your process/Follow-up rules",
      "Alerts and data/Notifications",
      "Alerts and data/Connections",
      "Alerts and data/Data",
      "/About",
    ],
  );
});

test("hash links resolve to a section, old hashes included", () => {
  assert.equal(resolveSection("#updates"), "updates");
  assert.equal(resolveSection("lead-preferences"), "lead-preferences");
  assert.equal(resolveSection("#mcp"), "ai-connections");
  assert.equal(resolveSection("#google"), "connections");
  assert.equal(resolveSection("#connections"), "connections");
  assert.equal(resolveSection("#rules"), "follow-up-rules");
  assert.equal(resolveSection("#Updates"), "updates");
  assert.equal(resolveSection("#nope"), null);
  assert.equal(resolveSection(""), null);
  assert.equal(resolveSection(null), null);
});

test("default section: Updates when an update is out, otherwise General", () => {
  assert.equal(defaultSection({ updateAvailable: true }), "updates");
  assert.equal(defaultSection({ updateAvailable: false }), "general");
  assert.equal(defaultSection({ updateAvailable: true, googleNotice: true }), "connections");
});

test("links on the Settings page switch sections; other links do not", () => {
  const here = "https://crm.example.com/crm/settings#general";
  assert.equal(sectionFromHref("/crm/settings#updates", here), "updates");
  assert.equal(sectionFromHref("#scoring-filter", here), "scoring-filter");
  assert.equal(sectionFromHref("https://crm.example.com/crm/settings#mcp", here), "ai-connections");
  assert.equal(sectionFromHref("/crm/settings", here), null);
  assert.equal(sectionFromHref("/crm/#updates", here), null);
  assert.equal(sectionFromHref("https://other.example.com/crm/settings#updates", here), null);
  assert.equal(sectionFromHref("/crm/settings?google=calendar#updates", here), null);
});

test("dots and labels in the menu", () => {
  const allSet = { masterCvSet: true, leadRulesSet: true, scoringFilterSet: true };
  assert.deepEqual(sectionBadges({ updateAvailable: false, reconnectAi: false, ...allSet }), {});
  assert.deepEqual(sectionBadges({ updateAvailable: true, reconnectAi: false, ...allSet }), { updates: { dot: true, label: "New" } });
  assert.deepEqual(sectionBadges({ updateAvailable: true, reconnectAi: true, ...allSet }), {
    updates: { dot: true, label: "New" },
    "ai-connections": { dot: true, label: null },
  });
  // Reconnect only matters once there is an update to install.
  assert.deepEqual(sectionBadges({ updateAvailable: false, reconnectAi: true, ...allSet }), {});
  assert.deepEqual(sectionBadges({ updateAvailable: false, reconnectAi: false, masterCvSet: false, leadRulesSet: false, scoringFilterSet: false }), {
    "master-cv": { dot: false, label: "Not set" },
    "lead-preferences": { dot: false, label: "Not set" },
    "scoring-filter": { dot: false, label: "Not set" },
  });
});

test("phone dropdown labels carry the same marks", () => {
  assert.equal(optionLabel("General", undefined), "General");
  assert.equal(optionLabel("Updates", { dot: true, label: "New" }), "Updates (New)");
  assert.equal(optionLabel("AI connections", { dot: true, label: null }), "AI connections ●");
  assert.equal(optionLabel("Master CV", { dot: false, label: "Not set" }), "Master CV (Not set)");
});

test("unsaved changes in the shown section ask before switching", () => {
  const store = createUnsavedStore();
  assert.equal(switchDecision("general", "general", store), "stay");
  assert.equal(switchDecision("general", "updates", store), "go");
  store.set("general", "form-a", true);
  store.set("general", "form-b", true);
  assert.equal(switchDecision("general", "updates", store), "ask");
  assert.equal(switchDecision("pipelines", "updates", store), "go");
  store.set("general", "form-a", false);
  assert.equal(switchDecision("general", "updates", store), "ask");
  store.set("general", "form-b", false);
  assert.equal(switchDecision("general", "updates", store), "go");
  store.set("master-cv", "cv", true);
  store.clear("master-cv");
  assert.equal(store.isDirty("master-cv"), false);
  assert.equal(leaveQuestion("master-cv"), "Master CV has unsaved changes. Leave without saving?");
  assert.doesNotMatch(leaveQuestion("master-cv"), /\u2014/);
});

test("forms with default values notice edits and forget them after a save", () => {
  const text = { type: "text", value: "Senior", defaultValue: "Senior" };
  const box = { type: "checkbox", checked: true, defaultChecked: true };
  const option = { selected: true, defaultSelected: true };
  const other = { selected: false, defaultSelected: false };
  const select = { type: "select-one", options: [option, other] };
  const submit = { type: "submit", value: "x", defaultValue: "" };
  const fields = [text, box, select, submit];
  assert.equal(fieldsDirty(fields), false);
  text.value = "Lead";
  assert.equal(fieldsDirty(fields), true);
  text.value = "Senior";
  box.checked = false;
  assert.equal(fieldsDirty(fields), true);
  box.checked = true;
  option.selected = false;
  other.selected = true;
  assert.equal(fieldsDirty(fields), true);
  markFieldsSaved(fields);
  assert.equal(fieldsDirty(fields), false);
});

test("groups fold and open, and the group of the current section stays open", () => {
  let folded = toggleFoldedGroup([], "Your process");
  assert.deepEqual(folded, ["Your process"]);
  assert.equal(isGroupOpen(folded, "Your process", "general"), false);
  assert.equal(isGroupOpen(folded, "Start", "general"), true);
  // Showing a section inside a folded group opens that group.
  assert.equal(isGroupOpen(folded, "Your process", "pipelines"), true);
  folded = toggleFoldedGroup(folded, "Start");
  assert.deepEqual(folded, ["Start", "Your process"]);
  assert.equal(isGroupOpen(folded, "Start", "general"), true);
  folded = toggleFoldedGroup(folded, "Your process");
  assert.deepEqual(folded, ["Start"]);
  assert.deepEqual(NAMED_GROUPS, ["Start", "About you", "Your process", "Alerts and data"]);
});

test("folded groups are remembered as JSON and bad values are ignored", () => {
  const stored = JSON.stringify(toggleFoldedGroup(toggleFoldedGroup([], "Alerts and data"), "About you"));
  assert.deepEqual(parseFoldedGroups(stored), ["About you", "Alerts and data"]);
  assert.deepEqual(parseFoldedGroups('["Nope", "Start", ""]'), ["Start"]);
  assert.deepEqual(parseFoldedGroups("not json"), []);
  assert.deepEqual(parseFoldedGroups('{"Start":true}'), []);
  assert.deepEqual(parseFoldedGroups(null), []);
});

test("a folded group carries the marks of its sections", () => {
  const badges = sectionBadges({ updateAvailable: true, reconnectAi: true, masterCvSet: false, leadRulesSet: true, scoringFilterSet: false });
  assert.deepEqual(groupBadge("Start", badges), { dot: true, label: "New" });
  assert.deepEqual(groupBadge("About you", badges), { dot: false, label: "Not set" });
  assert.equal(groupBadge("Your process", badges), null);
  assert.deepEqual(groupBadge("Start", { "ai-connections": { dot: true, label: null } }), { dot: true, label: null });
});
