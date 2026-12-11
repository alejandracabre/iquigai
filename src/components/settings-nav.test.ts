import "./test-db-env";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PresetNotice } from "./PresetNotice";
import { SettingsMenuGroup, SettingsNav, unsavedSettings, useUnsavedChanges, type SettingsSectionView } from "./SettingsNav";
import { SETTINGS_SECTIONS } from "@/lib/settings-nav";

const sections: SettingsSectionView[] = SETTINGS_SECTIONS.map((section) => ({
  id: section.id,
  content: h("p", null, `Body of ${section.title}`),
}));

function render(fallback: "general" | "updates", badges = {}) {
  return renderToStaticMarkup(h(SettingsNav, { sections, badges, fallback }));
}

test("desktop menu lists every section with a hash link", () => {
  const html = render("general");
  for (const section of SETTINGS_SECTIONS) assert.match(html, new RegExp(`href="#${section.id}"`));
  for (const group of ["Start", "About you", "Your process", "Alerts and data"]) assert.match(html, new RegExp(`>${group}<`));
  assert.match(html, /aria-current="page"[^>]*><span[^>]*>General</);
});

test("only the chosen section is shown", () => {
  const general = render("general");
  assert.match(general, /Body of General/);
  assert.doesNotMatch(general, /Body of Updates/);
  const updates = render("updates");
  assert.match(updates, /Body of Updates/);
  assert.doesNotMatch(updates, /Body of General/);
  assert.match(updates, /<h2[^>]*>Updates<\/h2>/);
});

test("phone dropdown says Section and lists every section", () => {
  const html = render("general", { updates: { dot: true, label: "New" }, "master-cv": { dot: false, label: "Not set" } });
  assert.match(html, /Section:/);
  assert.match(html, /<select[^>]*aria-label="Settings section"/);
  assert.match(html, /<option value="updates">Updates \(New\)<\/option>/);
  assert.match(html, /<option value="master-cv">Master CV \(Not set\)<\/option>/);
  assert.match(html, /<option value="about">About<\/option>/);
});

test("menu shows the dot, New and Not set marks", () => {
  const html = render("general", {
    updates: { dot: true, label: "New" },
    "ai-connections": { dot: true, label: null },
    "lead-preferences": { dot: false, label: "Not set" },
  });
  const item = (id: string) => html.slice(html.indexOf(`href="#${id}"`), html.indexOf("</a>", html.indexOf(`href="#${id}"`)));
  assert.match(item("updates"), />New</);
  assert.match(item("updates"), /Needs attention/);
  assert.match(item("ai-connections"), /Needs attention/);
  assert.match(item("lead-preferences"), />Not set</);
  assert.doesNotMatch(item("lead-preferences"), /Needs attention/);
  assert.doesNotMatch(item("general"), /Needs attention|Not set|New/);
});

test("the unsaved hook does nothing outside Settings", () => {
  function Form() {
    useUnsavedChanges(true);
    return null;
  }
  assert.equal(renderToStaticMarkup(h(Form)), "");
  assert.equal(unsavedSettings.isDirty("general"), false);
});

test("the board banner and the Clear or Keep notice link straight to their sections", () => {
  const banner = readFileSync(new URL("./UpdateBanner.tsx", import.meta.url), "utf8");
  assert.match(banner, /href="\/settings#updates"/);
  assert.match(renderToStaticMarkup(h(PresetNotice)), /href="\/settings#lead-preferences"/);
  const header = readFileSync(new URL("./AppHeader.tsx", import.meta.url), "utf8");
  assert.match(header, /href="\/settings#ai-connections"/);
});

test("Settings copy has no em dashes", () => {
  for (const file of ["./SettingsNav.tsx", "../lib/settings-nav.ts", "../app/settings/page.tsx", "./PresetNotice.tsx"]) {
    assert.doesNotMatch(readFileSync(new URL(file, import.meta.url), "utf8"), /\u2014/, file);
  }
});

const marks = {
  updates: { dot: true, label: "New" },
  "master-cv": { dot: false, label: "Not set" },
};

function group(name: "Start" | "About you", open: boolean) {
  return renderToStaticMarkup(h(SettingsMenuGroup, { group: name, open, active: "pipelines", badges: marks, onToggle: () => {} }));
}

test("group titles are buttons with aria-expanded and a chevron", () => {
  const html = render("general");
  for (const name of ["Start", "About you", "Your process", "Alerts and data"]) {
    assert.match(html, new RegExp(`<button type="button" aria-expanded="true" aria-controls="settings-group-[a-z-]+"[^>]*>.*?<span[^>]*>${name}</span>`));
  }
  assert.doesNotMatch(html, /uppercase/);
  // About sits on its own after the groups.
  assert.ok(html.indexOf('href="#about"') > html.indexOf('href="#data"'));
  assert.doesNotMatch(html, /aria-expanded="[a-z]+"[^>]*>(?:(?!<\/button>).)*About</);
});

test("a folded group hides its items and shows their marks on the title", () => {
  const folded = group("Start", false);
  assert.match(folded, /aria-expanded="false"/);
  assert.match(folded, /<ul id="settings-group-start" hidden=""/);
  const title = folded.slice(0, folded.indexOf("</button>"));
  assert.match(title, />New</);
  assert.match(title, /Needs attention/);
  const notSet = group("About you", false);
  assert.match(notSet.slice(0, notSet.indexOf("</button>")), />Not set</);
});

test("an open group shows marks on its items, not on the title", () => {
  const open = group("Start", true);
  assert.match(open, /aria-expanded="true"/);
  assert.doesNotMatch(open, /hidden=""/);
  assert.doesNotMatch(open.slice(0, open.indexOf("</button>")), /New|Needs attention/);
  assert.match(open, /href="#updates"[^]*>New</);
});

test("phone dropdown shows the groups as headings", () => {
  const html = render("general");
  for (const name of ["Start", "About you", "Your process", "Alerts and data"]) assert.match(html, new RegExp(`<optgroup label="${name}">`));
});
