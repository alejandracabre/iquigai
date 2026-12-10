"use server";

import { revalidatePath } from "next/cache";
import { dismissedRuleKeys, dismissRule, leadExampleRows, loadLeadRules, saveLeadRules as writeRules } from "@/lib/lead-rules-store";
import { suggestRules, type LeadRules } from "@/lib/lead-rules";
import { assertLocalWriteAllowed } from "@/lib/database-host";
import { db } from "@/lib/db";
import { PRESET_NOTICE_KEY, presetClearPlan, presetNotice } from "@/lib/preset-notice";
import { readScoringFilter } from "@/lib/scoring-filter";

export async function saveLeadRules(input: {
  roleTitles: string;
  places: string;
  locationRule: boolean;
  employeesMin: string;
  employeesMax: string;
  skipTerms: string;
  excludedIndustries: string;
  minimumComp: string;
  autoDisqualify: boolean;
  hireProvince: string;
  provinceRule: boolean;
}): Promise<void> {
  const rules: LeadRules = {
    roleTitles: splitList(input.roleTitles),
    places: splitList(input.places),
    locationRule: input.locationRule,
    employeesMin: numberOrNull(input.employeesMin),
    employeesMax: numberOrNull(input.employeesMax),
    skipTerms: splitList(input.skipTerms),
    excludedIndustries: splitList(input.excludedIndustries),
    minimumComp: numberOrNull(input.minimumComp),
    autoDisqualify: input.autoDisqualify,
    hireProvince: input.hireProvince.trim(),
    provinceRule: input.provinceRule,
  };
  await writeRules(rules);
  revalidatePath("/settings");
}

export async function acceptLeadRule(key: string): Promise<void> {
  const [rules, rows, dismissed] = await Promise.all([loadLeadRules(), leadExampleRows(), dismissedRuleKeys()]);
  const suggestion = suggestRules(rows, dismissed, new Date()).find((item) => item.key === key);
  if (!suggestion) return;
  const next = { ...rules, ...suggestion.patch };
  if (suggestion.patch.excludedIndustries) {
    next.excludedIndustries = [...new Set([...rules.excludedIndustries, ...suggestion.patch.excludedIndustries])];
  }
  if (suggestion.patch.roleTitles) next.roleTitles = suggestion.patch.roleTitles;
  await writeRules(next);
  revalidatePath("/settings");
}

export async function dismissLeadRule(key: string): Promise<void> {
  await dismissRule(key);
  revalidatePath("/settings");
}

function splitList(value: string): string[] {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function numberOrNull(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const number = Number(trimmed);
  return Number.isFinite(number) ? Math.round(number) : null;
}

export async function keepPresetDefaults(): Promise<void> {
  assertLocalWriteAllowed();
  await dismissRule(PRESET_NOTICE_KEY);
  revalidatePath("/settings");
}

export async function clearPresetDefaults(): Promise<void> {
  assertLocalWriteAllowed();
  const [rules, filter, dismissed] = await Promise.all([loadLeadRules(), readScoringFilter(), dismissedRuleKeys()]);
  const plan = presetClearPlan(presetNotice({ rules, filter, dismissed }));
  if (plan.rules) await writeRules(plan.rules);
  if (plan.filter) {
    await db.syncState.upsert({
      where: { id: 1 },
      create: { id: 1, scoreTitles: plan.filter.titles, scorePlaces: plan.filter.places },
      update: { scoreTitles: plan.filter.titles, scorePlaces: plan.filter.places },
    });
  }
  await dismissRule(PRESET_NOTICE_KEY);
  revalidatePath("/settings");
}
