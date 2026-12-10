import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_LEAD_RULES, hasLeadRules, isPresetLeadRules, leadPreferencesView, likeLines, PRESET_LEAD_RULES, ruleBreach, suggestRules, type ExampleRow, type LeadFacts, type LeadRules } from "./lead-rules";

const rules: LeadRules = { ...PRESET_LEAD_RULES, places: ["Montreal", "Quebec", "Canada"], minimumComp: 150000, employeesMin: 20 };

test("rules flag the skip list, title, and location without an employee cap", () => {
  assert.equal(breach({ role: "Senior Product Marketing Manager", remote: "yes" }), "Rule: product marketing");
  assert.equal(breach({ role: "Product Designer", remote: "yes" }), "Rule: product designer");
  assert.equal(breach({ role: "Senior Project Manager", remote: "yes" }), "Rule: project manager");
  assert.equal(breach({ role: "Product Owner", remote: "yes" }), "Rule: product owner only");
  assert.equal(breach({ role: "Senior Product Owner / Product Manager", remote: "yes" }), null);
  assert.equal(breach({ role: "Senior PM", company: "North Agency", remote: "yes" }), "Rule: agency");
  assert.equal(breach({ role: "Senior PM", industry: "Crypto", remote: "yes" }), "Rule: crypto");
  assert.equal(breach({ role: "PM", remote: "yes" }), "Rule: role must contain Senior, Staff, Principal, Lead, Group PM, Head of Product, Director of Product");
  assert.equal(breach({ role: "Group Product Manager", remote: "yes", hq: "Canada" }), null);
  assert.equal(breach({ role: "Senior PM", remote: "yes", hq: "New York" }), "Rule: location");
  assert.equal(breach({ role: "Senior PM", remote: "yes", hq: "New York", remotePolicy: "Hires in Canada" }), null);
  assert.equal(breach({ role: "Senior PM", remote: "onsite", hq: "Montreal" }), null);
  assert.equal(breach({ role: "Senior PM", remote: "onsite", hq: "Toronto" }), "Rule: location");
  assert.equal(breach({ role: "Senior PM", remote: "yes", employees: "8000" }, DEFAULT_LEAD_RULES), null);
  assert.equal(breach({ role: "", remote: "yes" }, DEFAULT_LEAD_RULES), null);
  assert.equal(DEFAULT_LEAD_RULES.autoDisqualify, false);
  assert.equal(DEFAULT_LEAD_RULES.employeesMax, null);
});

test("a new install starts with no lead rules", () => {
  assert.deepEqual(DEFAULT_LEAD_RULES.roleTitles, []);
  assert.deepEqual(DEFAULT_LEAD_RULES.places, []);
  assert.deepEqual(DEFAULT_LEAD_RULES.skipTerms, []);
  assert.equal(DEFAULT_LEAD_RULES.locationRule, false);
  assert.equal(DEFAULT_LEAD_RULES.hireProvince, "");
  assert.equal(DEFAULT_LEAD_RULES.provinceRule, false);
  assert.equal(hasLeadRules(DEFAULT_LEAD_RULES), false);
  assert.equal(hasLeadRules({ ...DEFAULT_LEAD_RULES, places: ["Lisbon"] }), true);
  assert.equal(breach({ role: "Junior designer", remote: "onsite", hq: "Tokyo" }, DEFAULT_LEAD_RULES), null);
});

test("remote in Canada is not built in: your own locations decide", () => {
  const lisbon: LeadRules = { ...DEFAULT_LEAD_RULES, locationRule: true, places: ["Lisbon", "Portugal"] };
  assert.equal(breach({ role: "PM", remote: "yes", hq: "Canada" }, lisbon), "Rule: location");
  assert.equal(breach({ role: "PM", remote: "yes", hq: "Portugal" }, lisbon), null);
  assert.equal(breach({ role: "PM", remote: "yes", remotePolicy: "Remote, worldwide" }, lisbon), null);
  assert.equal(breach({ role: "PM", remote: "onsite", hq: "Lisbon" }, lisbon), null);
  assert.equal(breach({ role: "PM", remote: "onsite", hq: "Berlin" }, lisbon), "Rule: location");
  const montreal: LeadRules = { ...PRESET_LEAD_RULES };
  assert.equal(breach({ role: "Senior PM", remote: "yes", hq: "Canada" }, montreal), "Rule: location");
});

test("with Canada in My locations, Canadian remote roles still pass", () => {
  const mine: LeadRules = { ...PRESET_LEAD_RULES, places: ["Montreal", "Quebec", "Canada"] };
  assert.equal(breach({ role: "Senior PM", remote: "yes", remotePolicy: "US remote, hires in Canada" }, mine), null);
  assert.equal(breach({ role: "Senior PM", remote: "yes", hq: "New York", remotePolicy: "US remote, hires in Canada" }, mine), null);
  assert.equal(breach({ role: "Senior PM", remote: "yes", remotePolicy: "Remote (Canada)" }, mine), null);
  assert.equal(breach({ role: "Senior PM", remote: null, remotePolicy: "Remote (Canada)" }, mine), null);
  assert.equal(breach({ role: "Senior PM", remote: "yes", remotePolicy: "Remote, US only" }, mine), "Rule: location");
});

test("get_lead_preferences gives empty values and a hint when nothing is set", () => {
  const empty = leadPreferencesView(DEFAULT_LEAD_RULES);
  assert.deepEqual(empty.roleTitles, []);
  assert.match(empty.hint ?? "", /No lead rules yet/);
  assert.equal(leadPreferencesView(PRESET_LEAD_RULES).hint, undefined);
});

test("only the exact old shipped rules count as preset", () => {
  assert.equal(isPresetLeadRules(PRESET_LEAD_RULES), true);
  assert.equal(isPresetLeadRules({ ...PRESET_LEAD_RULES }), true);
  assert.equal(isPresetLeadRules({ ...PRESET_LEAD_RULES, places: ["Montreal", "Quebec", "Canada"] }), false);
  assert.equal(isPresetLeadRules({ ...PRESET_LEAD_RULES, minimumComp: 120000 }), false);
  assert.equal(isPresetLeadRules({ ...PRESET_LEAD_RULES, autoDisqualify: true }), false);
  assert.equal(isPresetLeadRules({ ...PRESET_LEAD_RULES, roleTitles: [...PRESET_LEAD_RULES.roleTitles].reverse() }), false);
  assert.equal(isPresetLeadRules(DEFAULT_LEAD_RULES), false);
});

test("a posting that leaves out Quebec gets a province rule chip", () => {
  const posting = "This role is open to candidates in AB, BC or ON only.";
  assert.equal(breach({ role: "Senior PM", remote: "yes", hq: "Canada", posting }), "Rule: must hire in Quebec");
  assert.equal(
    breach({ role: "Senior PM", remote: "yes", remotePolicy: "Must be located in Ontario, British Columbia, or Alberta." }),
    "Rule: must hire in Quebec",
  );
  assert.equal(breach({ role: "Senior PM", remote: "yes", description: "Open across Canada, including Quebec." }), null);
  assert.equal(breach({ role: "Senior PM", remote: "yes", posting }, { ...rules, provinceRule: false }), null);
});

test("a reason needs five uses in 60 days before it becomes a suggestion", () => {
  const now = new Date("2026-12-03T12:00:00.000Z");
  const rows = Array.from({ length: 5 }, (_, index) => bad("Not remote", `2026-11-${10 + index}`));
  rows.push(bad("Too junior", "2026-10-01"));
  const suggestions = suggestRules(rows, [], now);
  assert.deepEqual(suggestions.map((item) => item.key), ["Not remote"]);
  assert.equal(suggestRules(rows, ["Not remote"], now).length, 0);
});

test("what I like counts a group once it has three examples", () => {
  const rows = [good("Series A", "80"), good("Series A", "90"), badRow("Series A", "12")];
  assert.deepEqual(likeLines(rows), ["Series A: 2 of 3 good", "manual: 2 of 3 good"]);
});

function breach(patch: Partial<LeadFacts>, active: LeadRules = rules): string | null {
  return ruleBreach(
    {
      pipeline: "job",
      role: null,
      company: null,
      description: null,
      remote: null,
      hq: null,
      remotePolicy: null,
      employees: null,
      industry: null,
      comp: null,
      ...patch,
    },
    active,
  );
}

function bad(reason: string, createdAt: string): ExampleRow {
  return { verdict: "bad", reasons: [reason], source: "manual", createdAt, snapshot: {} };
}

function good(funding: string, employees: string): ExampleRow {
  return { verdict: "good", reasons: ["Got a real conversation"], source: "manual", createdAt: "2026-12-01", snapshot: { fundingRound: funding, employees } };
}

function badRow(funding: string, employees: string): ExampleRow {
  return { verdict: "bad", reasons: ["Company too early"], source: "manual", createdAt: "2026-12-01", snapshot: { fundingRound: funding, employees } };
}
