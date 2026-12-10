import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_LEAD_RULES, PRESET_LEAD_RULES } from "./lead-rules";
import { PRESET_SCORE_PLACES, PRESET_SCORE_TITLES } from "./match";
import { PRESET_NOTICE_KEY, PRESET_NOTICE_TEXT, presetClearPlan, presetNotice } from "./preset-notice";

const presetFilter = { titles: [...PRESET_SCORE_TITLES], places: [...PRESET_SCORE_PLACES] };
const emptyFilter = { titles: [], places: [] };

test("a fresh install shows no notice", () => {
  assert.equal(presetNotice({ rules: DEFAULT_LEAD_RULES, filter: emptyFilter, dismissed: [] }), null);
});

test("the notice shows only when saved values are exactly the old defaults", () => {
  assert.deepEqual(presetNotice({ rules: PRESET_LEAD_RULES, filter: presetFilter, dismissed: [] }), { leadRules: true, scoringFilter: true });
  assert.deepEqual(presetNotice({ rules: PRESET_LEAD_RULES, filter: emptyFilter, dismissed: [] }), { leadRules: true, scoringFilter: false });
  assert.deepEqual(presetNotice({ rules: DEFAULT_LEAD_RULES, filter: presetFilter, dismissed: [] }), { leadRules: false, scoringFilter: true });
  const edited = { ...PRESET_LEAD_RULES, places: ["Montreal"] };
  const editedFilter = { titles: presetFilter.titles, places: ["Montreal", "Quebec", "Canada", "Ottawa"] };
  assert.equal(presetNotice({ rules: edited, filter: editedFilter, dismissed: [] }), null);
  assert.match(PRESET_NOTICE_TEXT, /^These lead rules and regions came preset from the original setup\. Clear them and add your own\?$/);
});

test("Keep hides the notice for good", () => {
  assert.equal(presetNotice({ rules: PRESET_LEAD_RULES, filter: presetFilter, dismissed: [PRESET_NOTICE_KEY] }), null);
  assert.equal(presetNotice({ rules: PRESET_LEAD_RULES, filter: presetFilter, dismissed: ["Not remote"] })?.leadRules, true);
});

test("Clear empties only the parts that still hold the old defaults", () => {
  const both = presetClearPlan({ leadRules: true, scoringFilter: true });
  assert.deepEqual(both.rules, DEFAULT_LEAD_RULES);
  assert.deepEqual(both.filter, { titles: "", places: "" });
  const rulesOnly = presetClearPlan({ leadRules: true, scoringFilter: false });
  assert.equal(rulesOnly.filter, null);
  assert.deepEqual(presetClearPlan(null), { rules: null, filter: null });
  const after = presetNotice({ rules: both.rules!, filter: emptyFilter, dismissed: [] });
  assert.equal(after, null);
});
