import "./test-db-env";
import assert from "node:assert/strict";
import test from "node:test";
import { DndContext } from "@dnd-kit/core";
import { createElement as h, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PipelineProvider } from "./PipelineProvider";
import { Card } from "./Card";
import { Column } from "./Column";
import { promptTitle } from "./ClosedReasonModal";
import { StageChips } from "./StageChips";
import { StageNamesForm } from "./StageNamesForm";
import { TableView } from "./TableView";
import { publicCrmConfig } from "@/lib/config";
import { STAGES } from "@/lib/constants";
import type { BoardCard } from "@/lib/board";
import { applyTheme, classicFields, cleanStageNames, stageLabel, validateStageNames, type StageNames } from "@/lib/stage-names";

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

const doors: StageNames = validateStageNames({
  ...applyTheme(classicFields(), "doors"),
  job: { ...applyTheme(classicFields(), "doors").job, reasons: { Ghosted: "Silence" } },
});

function render(names: StageNames, node: ReactNode): string {
  return renderToStaticMarkup(h(PipelineProvider, { value: { ...publicCrmConfig(), stageNames: names }, children: node }));
}

const noop = () => {};

function table(names: StageNames, records: BoardCard[]) {
  return render(
    names,
    h(TableView, {
      records,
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

test("the board column shows the custom name and keeps its drop key", () => {
  const html = render(doors, h(DndContext, null, h(Column, { stage: "Applied", label: stageLabel(doors, "job", "Applied"), count: 2, children: null })));
  assert.match(html, />Knocked</);
  assert.doesNotMatch(html, />Applied</);
  const classic = render(cleanStageNames(null), h(DndContext, null, h(Column, { stage: "Applied", count: 2, children: null })));
  assert.match(classic, />Applied</);
});

test("the tile dropdown and closing pill use the custom names, the values stay internal", () => {
  const item = card({ id: "1", name: "Acme", company: "Acme", stage: "Discarded", closedReason: "Ghosted", furthestStep: "Applied" });
  const html = render(doors, h(DndContext, null, h(Card, { card: item, stages: STAGES.job, onStageChange: noop, onOpen: noop })));
  assert.match(html, /<option value="Discarded" selected="">Closed doors<\/option>/);
  assert.match(html, /<option value="Lead">Possibilities<\/option>/);
  assert.match(html, /Silence/);
});

test("Table filter and stage menu use the custom names", () => {
  const html = table(doors, [card({ id: "1", name: "Acme", company: "Acme", stage: "Offer" })]);
  assert.match(html, /<option value="Offer">Invitation<\/option>/);
  assert.match(html, /<option value="Offer" selected="">Invitation<\/option>/);
  assert.doesNotMatch(html, />Offer</);
});

test("stage chips and closing questions follow the names", () => {
  const html = renderToStaticMarkup(h(StageChips, { stages: ["Lead", "Applied"], value: "Lead", onChange: noop, label: (stage: string) => stageLabel(doors, "job", stage) }));
  assert.match(html, />Possibilities</);
  assert.match(html, />Knocked</);
  const shown = (pipeline: string, stage: string) => stageLabel(doors, pipeline, stage);
  assert.equal(promptTitle("discard", shown), "Why move it to Closed doors?");
  assert.equal(promptTitle("discard", (_pipeline, stage) => stage), "Why is this discarded?");
});

test("Settings shows the theme picker with the saved Doors names", () => {
  const html = render(doors, h(StageNamesForm, { names: doors }));
  assert.match(html, /<option value="doors" selected="">Doors<\/option>/);
  assert.match(html, /value="Possibilities"/);
  assert.match(html, /value="Silence"/);
  assert.match(html, /Reset to Classic/);
  assert.match(html, /maxLength="24"/);
  const classic = render(cleanStageNames(null), h(StageNamesForm, { names: cleanStageNames(null) }));
  assert.match(classic, /<option value="classic" selected="">Classic<\/option>/);
  assert.match(classic, /placeholder="Lead"/);
});
