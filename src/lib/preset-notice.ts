import { DEFAULT_LEAD_RULES, isPresetLeadRules, type LeadRules } from "@/lib/lead-rules";
import { isPresetScoringFilter, type ScoringFilter } from "@/lib/match";

// Up to v0.2.1 new installs got lead rules and a scoring filter from the
// original setup. Settings asks once whether to clear them. Saved values are
// never changed without a click.
export const PRESET_NOTICE_KEY = "preset-defaults-notice";

export const PRESET_NOTICE_TEXT = "These lead rules and regions came preset from the original setup. Clear them and add your own?";

export type PresetNotice = { leadRules: boolean; scoringFilter: boolean };

export function presetNotice(input: { rules: LeadRules; filter: ScoringFilter; dismissed: string[] }): PresetNotice | null {
  if (input.dismissed.includes(PRESET_NOTICE_KEY)) return null;
  const leadRules = isPresetLeadRules(input.rules);
  const scoringFilter = isPresetScoringFilter(input.filter);
  return leadRules || scoringFilter ? { leadRules, scoringFilter } : null;
}

// What Clear writes: only the parts that still hold the old defaults.
export function presetClearPlan(notice: PresetNotice | null): { rules: LeadRules | null; filter: { titles: string; places: string } | null } {
  if (!notice) return { rules: null, filter: null };
  return {
    rules: notice.leadRules ? { ...DEFAULT_LEAD_RULES } : null,
    filter: notice.scoringFilter ? { titles: "", places: "" } : null,
  };
}
