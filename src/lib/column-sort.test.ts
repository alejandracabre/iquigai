import assert from "node:assert/strict";
import test from "node:test";
import type { BoardCard } from "./board";
import {
  allColumnsValue,
  columnSortFor,
  COLUMN_SORTS,
  COLUMN_SORT_LABELS,
  COLUMN_SORT_SHORT,
  defaultColumnSort,
  isDefaultSorting,
  mergeSavedSorts,
  sortChoices,
  COLUMN_SORT_HINTS,
  parseBoardSortPrefs,
  resetColumnSorts,
  sortAllColumns,
  sortColumn,
  sortOneColumn,
  type BoardSortPrefs,
} from "./column-sort";
import { STAGES } from "./constants";

function card(patch: Partial<BoardCard> & Pick<BoardCard, "id" | "name">): BoardCard {
  return {
    pipeline: "job",
    stage: "Lead",
    closedReason: null,
    step: null,
    furthestStep: null,
    company: null,
    companyId: "co_test",
    companyCardCount: 1,
    role: null,
    remote: null,
    comp: null,
    nextStep: null,
    nextStepDate: null,
    lastTouchDate: null,
    firstContactDate: null,
    updatedAt: "2026-12-01T00:00:00.000Z",
    notes: null,
    origin: null,
    jobPostUrl: null,
    hiringManager: null,
    liveOpportunity: false,
    website: null,
    description: null,
    fundingRound: null,
    fundingAmount: null,
    fundingDate: null,
    employees: null,
    pmCount: null,
    matchRate: null,
    matchReasons: [],
    matchBadge: null,
    matchOverride: false,
    hasJobText: false,
    companyFit: null,
    pitch: null,
    hq: null,
    investors: null,
    companyLinkedin: null,
    researchSource: null,
    openRoles: null,
    openRolesUrl: null,
    openPmRoles: null,
    careersUrl: null,
    jobBoard: null,
    jobBoardGuessed: false,
    jobBoardUrl: null,
    jobBoardPath: null,
    rolesCheckedAt: null,
    remotePolicy: null,
    fieldMeta: {},
    contactCount: 0,
    roundCount: 0,
    openTaskCount: 0,
    aliases: [],
    createdAt: "2026-12-01T00:00:00.000Z",
    disqualifiedAt: null,
    ruleFlag: null,
    leadScore: null,
    leadVerdict: null,
    leadReasons: [],
    leadConfidence: null,
    ...patch,
  };
}

const names = (cards: BoardCard[]) => cards.map((item) => item.company);
const day = (value: string) => `${value}T12:00:00.000Z`;

test("Last activity: most recent touch first, falling back to first contact, then the last update", () => {
  const cards = [
    card({ id: "1", name: "Old", company: "Old", lastTouchDate: day("2026-11-01") }),
    card({ id: "2", name: "New", company: "New", lastTouchDate: day("2026-12-05") }),
    card({ id: "3", name: "First", company: "First", firstContactDate: day("2026-12-01") }),
    card({ id: "4", name: "Updated", company: "Updated", updatedAt: day("2026-11-15") }),
  ];
  assert.deepEqual(names(sortColumn(cards, "activity")), ["New", "First", "Updated", "Old"]);
});

test("Date added: newest first and oldest first", () => {
  const cards = [
    card({ id: "1", name: "B", company: "B", createdAt: day("2026-10-01") }),
    card({ id: "2", name: "A", company: "A", createdAt: day("2026-12-01") }),
    card({ id: "3", name: "C", company: "C", createdAt: day("2026-11-01") }),
  ];
  assert.deepEqual(names(sortColumn(cards, "added-newest")), ["A", "C", "B"]);
  assert.deepEqual(names(sortColumn(cards, "added-oldest")), ["B", "C", "A"]);
});

test("Match and lead score: highest first, missing last", () => {
  const cards = [
    card({ id: "1", name: "None", company: "None", matchRate: null, leadScore: null }),
    card({ id: "2", name: "Low", company: "Low", matchRate: 40, leadScore: 90 }),
    card({ id: "3", name: "High", company: "High", matchRate: 85, leadScore: 20 }),
  ];
  assert.deepEqual(names(sortColumn(cards, "match")), ["High", "Low", "None"]);
  assert.deepEqual(names(sortColumn(cards, "lead-score")), ["Low", "High", "None"]);
});

test("Company fit: highest first, missing last", () => {
  const cards = [
    card({ id: "1", name: "None", company: "None", companyFit: null }),
    card({ id: "2", name: "Low", company: "Low", companyFit: 30 }),
    card({ id: "3", name: "High", company: "High", companyFit: 90 }),
  ];
  assert.deepEqual(names(sortColumn(cards, "fit")), ["High", "Low", "None"]);
  assert.deepEqual(parseBoardSortPrefs({ job: { all: "fit", columns: {} } }), { job: { all: "fit", columns: {} } });
});

test("Next step date: overdue on top, then soonest, no date last", () => {
  const cards = [
    card({ id: "1", name: "Later", company: "Later", nextStepDate: day("2026-12-20") }),
    card({ id: "2", name: "None", company: "None", nextStepDate: null }),
    card({ id: "3", name: "Overdue", company: "Overdue", nextStepDate: day("2026-11-20") }),
    card({ id: "4", name: "Soon", company: "Soon", nextStepDate: day("2026-12-11") }),
  ];
  assert.deepEqual(names(sortColumn(cards, "next-step")), ["Overdue", "Soon", "Later", "None"]);
});

test("Days in this stage: longest first, unknown entry last", () => {
  const cards = [
    card({ id: "1", name: "Recent", company: "Recent", stageEnteredAt: day("2026-12-08") }),
    card({ id: "2", name: "Unknown", company: "Unknown" }),
    card({ id: "3", name: "Long", company: "Long", stageEnteredAt: day("2026-09-01") }),
  ];
  assert.deepEqual(names(sortColumn(cards, "days-in-stage")), ["Long", "Recent", "Unknown"]);
});

test("Company A to Z ignores case and falls back to the card name", () => {
  const cards = [
    card({ id: "1", name: "zeta", company: "zeta" }),
    card({ id: "2", name: "Beta", company: null }),
    card({ id: "3", name: "alpha", company: "alpha" }),
  ];
  assert.deepEqual(sortColumn(cards, "company").map((item) => item.name), ["alpha", "Beta", "zeta"]);
});

test("ties fall back to company A to Z, then id, so the order is stable", () => {
  const cards = [
    card({ id: "b", name: "Same", company: "Same", matchRate: 70 }),
    card({ id: "a", name: "Same", company: "Same", matchRate: 70 }),
    card({ id: "c", name: "Acme", company: "Acme", matchRate: 70 }),
  ];
  assert.deepEqual(sortColumn(cards, "match").map((item) => item.id), ["c", "a", "b"]);
  assert.deepEqual(sortColumn([...cards].reverse(), "match").map((item) => item.id), ["c", "a", "b"]);
});

test("every sort has a long and a short label without em dashes", () => {
  for (const sort of COLUMN_SORTS) {
    assert.ok(COLUMN_SORT_LABELS[sort] && COLUMN_SORT_SHORT[sort]);
    assert.doesNotMatch(COLUMN_SORT_LABELS[sort] + COLUMN_SORT_SHORT[sort], /\u2014/);
  }
});

test("column defaults for both pipelines", () => {
  assert.deepEqual(
    STAGES.job.map((stage) => defaultColumnSort("job", stage)),
    ["lead-score", "next-step", "next-step", "activity", "activity"],
  );
  assert.deepEqual(
    STAGES.fractional.map((stage) => defaultColumnSort("fractional", stage)),
    ["lead-score", "next-step", "next-step", "activity", "activity"],
  );
  assert.equal(columnSortFor({}, "job", "Applied"), "next-step");
  assert.equal(isDefaultSorting({}, "job"), true);
  assert.equal(allColumnsValue({}, "job"), "mixed");
});

test("Sort all columns sets every column; a column menu overrides it", () => {
  let prefs: BoardSortPrefs = {};
  prefs = sortAllColumns(prefs, "job", "match");
  assert.deepEqual(STAGES.job.map((stage) => columnSortFor(prefs, "job", stage)), ["match", "match", "match", "match", "match"]);
  assert.equal(allColumnsValue(prefs, "job"), "match");
  prefs = sortOneColumn(prefs, "job", "Offer", "company");
  assert.equal(columnSortFor(prefs, "job", "Offer"), "company");
  assert.equal(columnSortFor(prefs, "job", "Lead"), "match");
  assert.equal(allColumnsValue(prefs, "job"), "mixed");
  // Choosing "all" again replaces the column override.
  prefs = sortAllColumns(prefs, "job", "activity");
  assert.equal(columnSortFor(prefs, "job", "Offer"), "activity");
  // The other pipeline keeps its defaults.
  assert.equal(columnSortFor(prefs, "fractional", "Lead"), "lead-score");
});

test("Reset to defaults clears one pipeline only", () => {
  let prefs = sortAllColumns({}, "job", "company");
  prefs = sortOneColumn(prefs, "fractional", "Closed", "match");
  prefs = resetColumnSorts(prefs, "job");
  assert.equal(isDefaultSorting(prefs, "job"), true);
  assert.equal(columnSortFor(prefs, "job", "Lead"), "lead-score");
  assert.equal(columnSortFor(prefs, "fractional", "Closed"), "match");
});

test("saved sorts survive a round trip through JSON and drop anything unknown", () => {
  let prefs = sortAllColumns({}, "job", "match");
  prefs = sortOneColumn(prefs, "job", "Applied", "next-step");
  prefs = sortOneColumn(prefs, "fractional", "Lost", "company");
  assert.deepEqual(parseBoardSortPrefs(JSON.parse(JSON.stringify(prefs))), prefs);
  assert.deepEqual(
    parseBoardSortPrefs({
      job: { all: "nonsense", columns: { Applied: "match", Nowhere: "match", Offer: 3 } },
      other: { all: "match" },
      fractional: "bad",
    }),
    { job: { all: null, columns: { Applied: "match" } } },
  );
  assert.deepEqual(parseBoardSortPrefs(null), {});
  assert.deepEqual(parseBoardSortPrefs([]), {});
});

test("saving one pipeline keeps the other, and a reset removes only that pipeline", () => {
  const stored = JSON.parse(JSON.stringify(sortOneColumn(sortAllColumns({}, "job", "match"), "fractional", "Lost", "company")));
  const saved = mergeSavedSorts(stored, "job", { all: "activity", columns: { Offer: "company" } });
  assert.deepEqual(saved.job, { all: "activity", columns: { Offer: "company" } });
  assert.deepEqual(saved.fractional, { all: null, columns: { Lost: "company" } });
  const reset = mergeSavedSorts(saved, "job", null);
  assert.equal(reset.job, undefined);
  assert.deepEqual(reset.fractional, { all: null, columns: { Lost: "company" } });
  assert.deepEqual(mergeSavedSorts(null, "fractional", { all: "match", columns: {} }), { fractional: { all: "match", columns: {} } });
});

test("with Company fit hidden, the menus drop it and a saved fit sort falls back without being deleted", () => {
  assert.ok(sortChoices(true).includes("fit"));
  assert.ok(!sortChoices(false).includes("fit"));
  assert.equal(sortChoices(false).length, COLUMN_SORTS.length - 1);
  let prefs = sortAllColumns({}, "job", "fit");
  prefs = sortOneColumn(prefs, "job", "Offer", "fit");
  prefs = sortOneColumn(prefs, "job", "Applied", "match");
  // Hidden: Offer and the rest skip "fit" and use their defaults; Applied keeps Match.
  assert.equal(columnSortFor(prefs, "job", "Offer", false), "activity");
  assert.equal(columnSortFor(prefs, "job", "Lead", false), "lead-score");
  assert.equal(columnSortFor(prefs, "job", "Applied", false), "match");
  assert.equal(allColumnsValue(prefs, "job", false), "mixed");
  // Shown again: the saved choices come back.
  assert.equal(columnSortFor(prefs, "job", "Offer", true), "fit");
  assert.equal(columnSortFor(prefs, "job", "Lead", true), "fit");
  assert.equal(prefs.job?.all, "fit");
  assert.equal(isDefaultSorting(sortAllColumns({}, "job", "fit"), "job", false), true);
});

test("every sort has a short hint without em dashes", () => {
  for (const sort of COLUMN_SORTS) {
    assert.ok(COLUMN_SORT_HINTS[sort].length > 5);
    assert.doesNotMatch(COLUMN_SORT_HINTS[sort], /\u2014/);
  }
});
