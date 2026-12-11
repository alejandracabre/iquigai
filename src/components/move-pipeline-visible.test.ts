import "./test-db-env";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DndContext } from "@dnd-kit/core";
import { Card } from "./Card";
import { DiscardDialog, MovePipelineButton, StageOptions } from "./MoveMenu";
import { PipelineProvider } from "./PipelineProvider";
import { RecordDrawer } from "./RecordDrawer";
import type { BoardCard } from "@/lib/board";
import { publicCrmConfig } from "@/lib/config";
import { STAGES } from "@/lib/constants";
import { MOVE_OPTION, saveThenMove, stageMenu } from "@/lib/pipeline-move";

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

const labels = { job: "Job search", fractional: "Fractional PM" };

function withPipelines(second: boolean, children: ReactNode): ReturnType<typeof h> {
  const value = { ...publicCrmConfig(), jobLabel: labels.job, fractionalLabel: labels.fractional, secondPipeline: second };
  return h(PipelineProvider, { value, children });
}

// Options of the <select> whose aria-label starts with the given text, in order.
function selectOptions(html: string, ariaLabel: string): string[] {
  const start = html.indexOf(`aria-label="${ariaLabel}`);
  assert.ok(start >= 0, `no select labelled ${ariaLabel}`);
  const end = html.indexOf("</select>", start);
  return [...html.slice(start, end).matchAll(/<option value="([^"]*)"[^>]*>([^<]*)<\/option>/g)].map((match) => `${match[1]}=${match[2]}`);
}

function renderTile(second: boolean, item: BoardCard, onMovePipeline?: (card: BoardCard) => void): string {
  const tile = h(Card, { card: item, stages: STAGES[item.pipeline], onStageChange: () => {}, onOpen: () => {}, onMovePipeline });
  return renderToStaticMarkup(withPipelines(second, h(DndContext, null, tile)));
}

function renderDrawer(second: boolean, item: BoardCard): string {
  const drawer = h(RecordDrawer, { card: item, onClose: () => {}, onSaved: () => {}, onMoved: () => {}, onRemove: () => {} });
  return renderToStaticMarkup(withPipelines(second, drawer));
}

test("the stage menu ends with the move option only when the second pipeline is on", () => {
  assert.deepEqual(stageMenu("job", ["Lead", "Applied"], true, labels), [
    { value: "Lead", label: "Lead" },
    { value: "Applied", label: "Applied" },
    { value: MOVE_OPTION, label: "Move to Fractional PM..." },
  ]);
  assert.deepEqual(stageMenu("fractional", ["Lead"], true, labels).at(-1), { value: MOVE_OPTION, label: "Move to Job search..." });
  assert.deepEqual(stageMenu("job", ["Lead", "Applied"], false, labels), [
    { value: "Lead", label: "Lead" },
    { value: "Applied", label: "Applied" },
  ]);
});

test("stage options follow the pipeline setting from the provider", () => {
  const on = renderToStaticMarkup(withPipelines(true, h("select", { "aria-label": "Stage" }, h(StageOptions, { pipeline: "job", stages: STAGES.job }))));
  assert.equal(selectOptions(on, "Stage").at(-1), `${MOVE_OPTION}=Move to Fractional PM...`);
  const off = renderToStaticMarkup(withPipelines(false, h("select", { "aria-label": "Stage" }, h(StageOptions, { pipeline: "job", stages: STAGES.job }))));
  assert.ok(!off.includes(MOVE_OPTION));
});

test("card window header shows Move to the other pipeline next to Enrich and Save", () => {
  // Enrich only draws as a button when an AI key is set. A fake one is enough here.
  const savedKey = process.env.ANTHROPIC_API_KEY;
  process.env.ANTHROPIC_API_KEY = "sk-ant-test";
  let html: string;
  try {
    html = renderDrawer(true, card({ id: "c1", name: "Acme", company: "Acme" }));
  } finally {
    if (savedKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = savedKey;
  }
  const enrich = html.indexOf(">Enrich<");
  const move = html.indexOf(">Move to Fractional PM<");
  const save = html.indexOf(">Save<");
  assert.ok(enrich >= 0 && move > enrich && save > move, "Enrich, then Move to Fractional PM, then Save");
  const button = html.slice(html.lastIndexOf("<button", move), move);
  assert.match(button, /rounded-full border border-line px-3 py-1\.5 text-sm/);

  const fractional = renderDrawer(true, card({ id: "c2", name: "Beta", pipeline: "fractional" }));
  assert.ok(fractional.includes(">Move to Job search<"));
  assert.ok(!renderDrawer(false, card({ id: "c3", name: "Gamma" })).includes(">Move to Fractional PM<"));
});

test("card window stage dropdown ends with the move option when the second pipeline is on", () => {
  const on = selectOptions(renderDrawer(true, card({ id: "c1", name: "Acme" })), "Stage");
  assert.deepEqual(on, [...STAGES.job.map((stage) => `${stage}=${stage}`), `${MOVE_OPTION}=Move to Fractional PM...`]);
  const fractional = selectOptions(renderDrawer(true, card({ id: "c2", name: "Beta", pipeline: "fractional", stage: "Contacted" })), "Stage");
  assert.equal(fractional.at(-1), `${MOVE_OPTION}=Move to Job search...`);
  const off = selectOptions(renderDrawer(false, card({ id: "c3", name: "Gamma" })), "Stage");
  assert.deepEqual(off, STAGES.job.map((stage) => `${stage}=${stage}`));
});

test("board tile stage dropdown ends with the move option", () => {
  const item = card({ id: "c1", name: "Acme" });
  const on = selectOptions(renderTile(true, item, () => {}), "Move Acme");
  assert.deepEqual(on, [...STAGES.job.map((stage) => `${stage}=${stage}`), `${MOVE_OPTION}=Move to Fractional PM...`]);
  assert.deepEqual(selectOptions(renderTile(false, item, () => {}), "Move Acme"), STAGES.job.map((stage) => `${stage}=${stage}`));
  // A tile with no move box to open never offers the option.
  assert.ok(!renderTile(true, item).includes(MOVE_OPTION));
});

test("the header button hides when the second pipeline is off", () => {
  assert.equal(renderToStaticMarkup(withPipelines(false, h(MovePipelineButton, { pipeline: "job", onClick: () => {} }))), "");
  assert.match(renderToStaticMarkup(withPipelines(true, h(MovePipelineButton, { pipeline: "job", onClick: () => {} }))), />Move to Fractional PM</);
});

function buttons(html: string): string[] {
  return [...html.matchAll(/<button[^>]*class="([^"]*)"[^>]*>([^<]*)<\/button>/g)].map((match) => `${match[2]}${match[1].includes("bg-accent") ? " (primary)" : ""}`);
}

test("unsaved edits before a move offer Save and move first, then Discard and Cancel", () => {
  const noop = () => {};
  const move = renderToStaticMarkup(h(DiscardDialog, { intent: "move", onSaveAndMove: noop, onDiscard: noop, onCancel: noop }));
  assert.deepEqual(buttons(move), ["Save and move (primary)", "Discard", "Cancel"]);
  const saving = renderToStaticMarkup(h(DiscardDialog, { intent: "move", saving: true, onSaveAndMove: noop, onDiscard: noop, onCancel: noop }));
  assert.match(saving, />Saving\.\.\.</);
  // Closing the card window keeps the old choice.
  const close = renderToStaticMarkup(h(DiscardDialog, { intent: "close", onSaveAndMove: noop, onDiscard: noop, onCancel: noop }));
  assert.deepEqual(buttons(close), ["Discard (primary)", "Keep editing"]);
  assert.match(close, /Discard changes\?/);
});

test("Save and move opens the move box only after the save works", async () => {
  const steps: string[] = [];
  const ok = await saveThenMove(
    async () => {
      steps.push("save");
      return true;
    },
    () => steps.push("open move box"),
  );
  assert.equal(ok, true);
  assert.deepEqual(steps, ["save", "open move box"]);

  let opened = false;
  const failed = await saveThenMove(async () => false, () => {
    opened = true;
  });
  assert.equal(failed, false);
  assert.equal(opened, false);
});
