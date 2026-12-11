import { cache } from "react";
import { cleanStageNames, CLASSIC_STAGE_NAMES, type StageNames } from "@/lib/stage-names";

// Custom column names, read once per request. Classic when nothing is saved.
export const loadStageNames = cache(async (): Promise<StageNames> => {
  try {
    const { db } = await import("@/lib/db");
    const row = await db.appSetting.findUnique({ where: { id: 1 }, select: { stageNames: true } });
    return cleanStageNames(row?.stageNames ?? null);
  } catch {
    return CLASSIC_STAGE_NAMES;
  }
});
