import assert from "node:assert/strict";
import test from "node:test";
import { passesScoreFilter, type BoardCard } from "./board";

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

test("match filters keep real scores and open roles apart", () => {
  const high = card({ id: "a", name: "High", matchRate: 80 });
  const mid = card({ id: "b", name: "Mid", matchRate: 55 });
  const none = card({ id: "c", name: "None", companyFit: 85 });
  const roles = card({ id: "d", name: "Roles", openPmRoles: 2 });
  assert.equal(passesScoreFilter(high, "70"), true);
  assert.equal(passesScoreFilter(mid, "70"), false);
  assert.equal(passesScoreFilter(mid, "50"), true);
  assert.equal(passesScoreFilter(none, "50"), false);
  assert.equal(passesScoreFilter(none, "all"), true);
  assert.equal(passesScoreFilter(roles, "roles"), true);
  assert.equal(passesScoreFilter(none, "roles"), false);
});
