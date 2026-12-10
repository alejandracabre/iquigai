import assert from "node:assert/strict";
import test from "node:test";
import { chooseCardScore, movedResearchFit, passesCheapMatch, scoreIsFresh, PRESET_SCORE_TITLES, PRESET_SCORE_PLACES, defaultScoringFilter, scoringLines, isPresetScoringFilter } from "./match";

test("a senior remote PM role is worth an AI score", () => {
  assert.equal(passesCheapMatch({ title: "Senior Product Manager", remote: "yes", location: "Toronto" }), true);
  assert.equal(passesCheapMatch({ title: "Principal Product Manager (AI)", remote: null, location: "Remote, Canada" }), true);
  assert.equal(passesCheapMatch({ title: "Staff PM", remote: "yes", location: null }), true);
  assert.equal(passesCheapMatch({ title: "Group Product Manager", remote: null, location: "Hybrid" }), true);
  assert.equal(passesCheapMatch({ title: "Lead Product Manager", remote: "yes", location: "New York" }), true);
});

const preset = { titles: [...PRESET_SCORE_TITLES], places: [...PRESET_SCORE_PLACES] };

test("a junior, onsite, or non-PM title skips the AI", () => {
  assert.equal(passesCheapMatch({ title: "Product Manager", remote: "yes", location: "Remote" }, preset), false);
  assert.equal(passesCheapMatch({ title: "Senior Product Manager", remote: "no", location: "Toronto" }, preset), false);
  assert.equal(passesCheapMatch({ title: "Senior Product Manager", remote: "no", location: "New York" }, preset), false);
  assert.equal(passesCheapMatch({ title: "Senior Product Marketing Manager", remote: "yes", location: "Remote" }, preset), false);
});

test("product leadership and listed or unstated locations pass", () => {
  assert.equal(passesCheapMatch({ title: "Head of Product", remote: null, location: null }, preset), true);
  assert.equal(passesCheapMatch({ title: "Director of Product", remote: "no", location: "Montreal" }, preset), true);
  assert.equal(passesCheapMatch({ title: "Product Lead", remote: "no", location: "Québec" }, preset), true);
  assert.equal(passesCheapMatch({ title: "Senior Product Manager", remote: null, location: null }, preset), true);
  assert.equal(passesCheapMatch({ title: "Senior Product Manager", remote: null, location: "New York" }, preset), true);
  assert.equal(passesCheapMatch({ title: "Senior Product Manager", remote: "no", location: "Onsite, London" }, preset), false);
});

test("an empty scoring filter lets every product role through", () => {
  assert.deepEqual(defaultScoringFilter(), { titles: [], places: [] });
  assert.deepEqual(scoringLines(null), []);
  assert.deepEqual(scoringLines(""), []);
  assert.equal(passesCheapMatch({ title: "Product Manager", remote: "no", location: "Onsite, Tokyo" }), true);
  assert.equal(passesCheapMatch({ title: "Accountant", remote: "yes", location: "Remote" }), false);
  assert.equal(isPresetScoringFilter(preset), true);
  assert.equal(isPresetScoringFilter({ titles: preset.titles, places: ["Montreal"] }), false);
});

test("an imported match rate is company fit until a CV score exists", () => {
  assert.equal(movedResearchFit({ matchRate: 60, matchOverride: false, computed: false }), 60);
  assert.equal(movedResearchFit({ matchRate: 60, matchOverride: true, computed: false }), null);
  assert.equal(movedResearchFit({ matchRate: 72, matchOverride: false, computed: true }), null);
  assert.equal(movedResearchFit({ matchRate: null, matchOverride: false, computed: false }), null);
});

test("the card score is the tracked job post, or the best open role", () => {
  const postings = [
    { url: "https://jobs.example/senior", score: 72 },
    { url: "https://jobs.example/staff", score: 91 },
  ];
  assert.equal(chooseCardScore({ override: false, saved: null, jobPostUrl: "https://jobs.example/senior", postings }), 72);
  assert.equal(chooseCardScore({ override: false, saved: null, jobPostUrl: null, postings }), 91);
  assert.equal(chooseCardScore({ override: true, saved: 40, jobPostUrl: "https://jobs.example/senior", postings }), 40);
  assert.equal(chooseCardScore({ override: false, saved: 40, jobPostUrl: "https://jobs.example/missing", postings }), null);
});

test("a stored score is reused until the CV or the description changes", () => {
  const cv = new Date("2026-12-01T00:00:00.000Z");
  const same = { score: 72, matchCvAt: cv, matchTextKey: "abc", cvUpdatedAt: cv, textKey: "abc" };
  assert.equal(scoreIsFresh(same), true);
  assert.equal(scoreIsFresh({ ...same, textKey: "changed" }), false);
  assert.equal(scoreIsFresh({ ...same, cvUpdatedAt: new Date("2026-12-02T00:00:00.000Z") }), false);
  assert.equal(scoreIsFresh({ ...same, score: null }), false);
});
