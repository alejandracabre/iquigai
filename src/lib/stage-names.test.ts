import assert from "node:assert/strict";
import test from "node:test";
import { STAGES, isInactiveRecord } from "./constants";
import { callTool, instructionsText, withStageNames, type McpDeps } from "./mcp-tools";
import { jobOutcomes, lostReasons, type MetricRecord } from "./metrics";
import { metricLabeler, renameRows } from "./metric-names";
import {
  CLASSIC_STAGE_NAMES,
  applyTheme,
  classicFields,
  cleanStageNames,
  fieldsFromNames,
  matchingTheme,
  reasonKeyFrom,
  reasonLabel,
  stageKeyFrom,
  stageLabel,
  stageLabelAny,
  validateStageNames,
  type StageNames,
} from "./stage-names";

function doors(): StageNames {
  return cleanStageNames(applyTheme(classicFields(), "doors"));
}

test("a fresh install reads as Classic", () => {
  const names = cleanStageNames(null);
  assert.deepEqual(names, CLASSIC_STAGE_NAMES);
  assert.equal(matchingTheme(names), "classic");
  assert.equal(stageLabel(names, "job", "Lead"), "Lead");
  assert.equal(reasonLabel(names, "job", "Ghosted"), "Ghosted");
});

test("a theme fills the column fields for both pipelines and keeps reasons", () => {
  const typed = classicFields();
  typed.job.reasons.Rejected = "Not this time";
  const filled = applyTheme(typed, "doors");
  assert.deepEqual(STAGES.job.map((stage) => filled.job.stages[stage]), ["Possibilities", "Knocked", "Open doors", "Invitation", "Closed doors"]);
  assert.deepEqual(STAGES.fractional.map((stage) => filled.fractional.stages[stage]), ["Possibilities", "Reached out", "Open doors", "Partnership", "Closed doors"]);
  assert.equal(filled.job.reasons.Rejected, "Not this time");
  const garden = applyTheme(typed, "garden");
  assert.deepEqual(STAGES.fractional.map((stage) => garden.fractional.stages[stage]), ["Seeds", "Planted", "Growing", "Harvest", "Compost"]);
  const journey = applyTheme(typed, "journey");
  assert.deepEqual(STAGES.job.map((stage) => journey.job.stages[stage]), ["Curious", "Reached out", "In conversation", "Yes", "Let go"]);
  assert.equal(matchingTheme(cleanStageNames(garden)), "garden");
  // Fields stay editable: one edit makes it custom.
  garden.job.stages.Offer = "Bloom";
  assert.equal(matchingTheme(cleanStageNames(garden)), "custom");
  // Reset to Classic clears everything, reasons too.
  assert.deepEqual(cleanStageNames(classicFields()), CLASSIC_STAGE_NAMES);
});

test("blank and missing names fall back to the internal name", () => {
  const names = cleanStageNames({ job: { stages: { Lead: "  ", Applied: "Knocked", Nope: "x" }, reasons: { Ghosted: "" } } });
  assert.equal(stageLabel(names, "job", "Lead"), "Lead");
  assert.equal(stageLabel(names, "job", "Applied"), "Knocked");
  assert.equal(stageLabel(names, "fractional", "Contacted"), "Contacted");
  assert.equal(reasonLabel(names, "job", "Ghosted"), "Ghosted");
  assert.equal("Nope" in names.job.stages, false);
  const fields = fieldsFromNames(names);
  assert.equal(fields.job.stages.Lead, "");
  assert.equal(fields.job.stages.Applied, "Knocked");
});

test("saving checks length, em dashes and clashing names", () => {
  assert.throws(() => validateStageNames({ job: { stages: { Lead: "x".repeat(25) } } }), /24 characters/);
  assert.throws(() => validateStageNames({ job: { stages: { Lead: "Open \u2014 doors" } } }), /em dash/);
  assert.throws(() => validateStageNames({ job: { stages: { Lead: "Seeds", Applied: "seeds" } } }), /Two columns/);
  assert.throws(() => validateStageNames({ job: { stages: { Lead: "Applied" } } }), /another column/);
  assert.throws(() => validateStageNames({ fractional: { reasons: { Budget: "Ghosted" } } }), /another reason/);
  assert.equal(validateStageNames({ job: { stages: { Lead: "Seeds" } } }).job.stages.Lead, "Seeds");
});

test("custom names and keys both resolve to the internal key", () => {
  const names = doors();
  assert.equal(stageKeyFrom(names, "job", "Knocked"), "Applied");
  assert.equal(stageKeyFrom(names, "job", "closed DOORS"), "Discarded");
  assert.equal(stageKeyFrom(names, "job", "Applied"), "Applied");
  assert.equal(stageKeyFrom(names, "fractional", "Reached out"), "Contacted");
  assert.equal(stageKeyFrom(names, "job", "Nowhere"), null);
  const reasons = validateStageNames({ job: { reasons: { Ghosted: "Silence" } } });
  assert.equal(reasonKeyFrom(reasons, "job", "silence"), "Ghosted");
  assert.equal(reasonKeyFrom(reasons, "job", "Ghosted"), "Ghosted");
  assert.equal(stageLabelAny(names, "In progress"), "Open doors");
  assert.equal(stageLabelAny(doors(), "Applied"), "Knocked");
});

test("rules keep using the internal names", () => {
  const names = doors();
  // Nothing about a rename changes what counts as inactive.
  assert.equal(isInactiveRecord("Discarded", null), true);
  assert.equal(isInactiveRecord(stageLabel(names, "job", "Discarded"), null), false);
  const record = (patch: Partial<MetricRecord>): MetricRecord => ({
    id: "r",
    pipeline: "job",
    stage: "Discarded",
    step: null,
    furthestStep: "Applied",
    closedReason: "Ghosted",
    origin: "applied",
    name: "Acme",
    company: "Acme",
    aliases: [],
    firstContactDate: "2026-11-01T12:00:00.000Z",
    lastTouchDate: "2026-11-02T12:00:00.000Z",
    createdAt: "2026-10-01T12:00:00.000Z",
    touches: [],
    rounds: [],
    outreach: [],
    disqualifiedAt: null,
    ...patch,
  });
  const now = new Date("2026-12-01T12:00:00.000Z");
  const records = [record({}), record({ id: "f", pipeline: "fractional", stage: "Lost", closedReason: "Budget" })];
  const plain = jobOutcomes(records, "all", now);
  const reasons = validateStageNames({ job: { reasons: { Ghosted: "Silence" } }, fractional: { reasons: { Budget: "Too pricey" } } });
  const shown = renameRows(plain, metricLabeler(reasons, "job"));
  assert.deepEqual(shown.map((row) => row.count), plain.map((row) => row.count));
  assert.equal(shown.find((row) => row.key === "Ghosted")?.label, "Silence");
  assert.equal(shown.find((row) => row.key === "Ghosted")?.count, 1);
  const lost = renameRows(lostReasons(records, "all", now), metricLabeler(reasons, "fractional"));
  assert.equal(lost.find((row) => row.key === "Budget")?.label, "Too pricey");
  assert.equal(lost.find((row) => row.key === "Budget")?.count, 1);
});

function deps(names: StageNames, overrides: Partial<McpDeps> = {}): McpDeps {
  const unused = async () => {
    throw new Error("not used");
  };
  return new Proxy({ stageNames: async () => names, ...overrides } as McpDeps, {
    get(target, key) {
      return key in target ? target[key as keyof McpDeps] : unused;
    },
  });
}

test("MCP update_stage accepts the custom name or the key, and replies with the custom name", async () => {
  const names = doors();
  const moves: { stage: string; closedReason: string | null }[] = [];
  const reasons = validateStageNames({ ...names, job: { ...names.job, reasons: { Ghosted: "Silence" } } });
  const fake = deps(reasons, {
    recordPipeline: async () => "job",
    updateStage: async (input) => {
      moves.push({ stage: input.stage, closedReason: input.closedReason });
      return { id: input.id, pipeline: "job", stage: input.stage, closedReason: input.closedReason };
    },
  });
  const custom = await callTool("update_stage", { id: "c1", stage: "Closed doors", closedReason: "silence", confirmed: true }, "write", fake, "{}");
  const key = await callTool("update_stage", { id: "c1", stage: "Discarded", closedReason: "Ghosted", confirmed: true }, "write", fake, "{}");
  assert.equal(custom.isError, false);
  assert.equal(key.isError, false);
  assert.deepEqual(moves, [
    { stage: "Discarded", closedReason: "Ghosted" },
    { stage: "Discarded", closedReason: "Ghosted" },
  ]);
  assert.deepEqual(custom.data, { id: "c1", pipeline: "job", stage: "Closed doors", closedReason: "Silence" });
});

test("MCP list_missing_fields and create_record take the custom name", async () => {
  const names = doors();
  const seen: string[] = [];
  const fake = deps(names, {
    listMissingFields: async (_pipeline, stage) => {
      seen.push(stage);
      return [];
    },
    createRecord: async (input) => {
      seen.push(input.stage ?? "");
      return { id: "n", pipeline: input.pipeline, stage: input.stage };
    },
  });
  await callTool("list_missing_fields", { pipeline: "fractional", stage: "Reached out" }, "read", fake);
  await callTool("list_missing_fields", { pipeline: "fractional", stage: "Contacted" }, "read", fake);
  const created = await callTool("create_record", { pipeline: "job", company: "Acme", stage: "Knocked", confirmed: true }, "write", fake, "{}");
  assert.deepEqual(seen, ["Contacted", "Contacted", "Applied"]);
  assert.deepEqual(created.data, { id: "n", pipeline: "job", stage: "Knocked" });
  const wrong = await callTool("list_missing_fields", { pipeline: "job", stage: "Nowhere" }, "read", fake);
  assert.equal(wrong.isError, true);
});

test("MCP replies swap nested stage names by pipeline", () => {
  const names = doors();
  const reply = withStageNames({ items: [{ pipeline: "fractional", stage: "Contacted" }, { pipeline: "job", stage: "Applied", nested: { stage: "Offer" } }] }, names);
  assert.deepEqual(reply, { items: [{ pipeline: "fractional", stage: "Reached out" }, { pipeline: "job", stage: "Knocked", nested: { stage: "Invitation" } }] });
});

test("MCP instructions list the current names, and Classic stays as before", () => {
  const classic = instructionsText("CRM", "Freelance", "Sam");
  assert.match(classic, /Job search stages: Lead, Applied, In progress, Offer, Discarded\./);
  assert.doesNotMatch(classic, /custom names/);
  const custom = instructionsText("CRM", "Freelance", "Sam", "Job search", true, doors());
  assert.match(custom, /Job search stages: Possibilities \(key Lead\), Knocked \(key Applied\)/);
  assert.match(custom, /Freelance stages: Possibilities \(key Lead\), Reached out \(key Contacted\)/);
  assert.match(custom, /Tools accept the custom name or the key/);
  assert.doesNotMatch(custom, /\u2014/);
});
