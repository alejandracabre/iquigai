import "./test-db-env";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement as h, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PipelineProvider } from "./PipelineProvider";
import { TableView } from "./TableView";
import { CompanyFitLine } from "./MatchRate";
import { ScoreBadge } from "./ScoreBadge";
import { LeadScoreMark } from "./LeadScoreMark";
import { ScoresExplained } from "./ScoresExplained";
import { publicCrmConfig } from "@/lib/config";
import type { BoardCard } from "@/lib/board";
import { SCORE_HELP } from "@/lib/scores";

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

function withFit(show: boolean, node: ReactNode) {
  return renderToStaticMarkup(h(PipelineProvider, { value: { ...publicCrmConfig(), showCompanyFit: show }, children: node }));
}

const noop = () => {};

function table(show: boolean) {
  return withFit(
    show,
    h(TableView, {
      records: [card({ id: "1", name: "Acme", company: "Acme", companyFit: 77, matchRate: 64 })],
      pipeline: "job",
      onStageChange: noop,
      onOpen: noop,
      onMovePipeline: async () => true,
      onPatch: noop,
      onUpdated: noop,
      onRemove: noop,
      onFindDuplicates: noop,
      onReviewDuplicate: noop,
      duplicateIds: new Set<string>(),
      duplicateCount: 0,
      onDisqualified: noop,
      onRestored: noop,
      initialHideInactive: false,
    }),
  );
}

test("Company fit is off by default", () => {
  assert.equal(publicCrmConfig().showCompanyFit, false);
});

test("Table view hides the Fit column when Company fit is off, and shows it when on", () => {
  const off = table(false);
  assert.doesNotMatch(off, />Fit</);
  assert.doesNotMatch(off, />77</);
  assert.match(off, />64</);
  const on = table(true);
  assert.match(on, />Fit</);
  assert.match(on, />77</);
  assert.match(on, new RegExp(`title="${SCORE_HELP.fit.replace(/[()]/g, "\\$&")} Click to sort."`));
});

test("the card window hides Company fit when off, and shows it when on", () => {
  assert.equal(withFit(false, h(CompanyFitLine, { value: 77 })), "");
  const on = withFit(true, h(CompanyFitLine, { value: 77 }));
  assert.match(on, /Company fit \(research estimate\) · 77/);
  assert.equal(withFit(true, h(CompanyFitLine, { value: null })), "");
});

test("the board sort menus offer Company fit only when it is on", () => {
  const board = readFileSync(new URL("./Board.tsx", import.meta.url), "utf8");
  assert.match(board, /sortChoices\(showFit\)\.map/);
  assert.match(board, /sorts=\{sortChoices\(showFit\)\}/);
  assert.match(board, /columnSortFor\(sortPrefs, pipeline, stage, showFit\)/);
  assert.doesNotMatch(board, /COLUMN_SORTS\.map/);
});

test("the Match badge and the Lead pill explain themselves on hover", () => {
  const match = renderToStaticMarkup(h(ScoreBadge, { score: 72 }));
  assert.match(match, /title="Match 72: how well the job fits your Master CV\."/);
  const lead = renderToStaticMarkup(h(LeadScoreMark, { score: 30, verdict: "good", reasons: [], confidence: "high" }));
  assert.match(lead, /title="Lead 30: whether it&#x27;s worth your time, from your rules and past choices\."/);
});

test("Settings explains the three scores and has the Show Company fit switch", () => {
  const off = renderToStaticMarkup(h(ScoresExplained, { showCompanyFit: false }));
  assert.match(off, /Match: how well the job fits your Master CV\./);
  assert.match(off, /Lead score: whether it&#x27;s worth your time, from your rules and past choices\./);
  assert.match(off, /Company fit \(optional\): a research estimate from industry and stage\./);
  assert.match(off, /<input type="checkbox"\/>Show Company fit/);
  const on = renderToStaticMarkup(h(ScoresExplained, { showCompanyFit: true }));
  assert.match(on, /<input type="checkbox" checked=""\/>Show Company fit/);
});
