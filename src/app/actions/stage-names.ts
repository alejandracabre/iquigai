"use server";

import { revalidatePath } from "next/cache";
import { assertLocalWriteAllowed } from "@/lib/database-host";
import { db } from "@/lib/db";
import { validateStageNames, type StageNames } from "@/lib/stage-names";

// Saves custom column and closing reason names. Display only: stored stages
// and reasons keep their internal names.
export async function saveStageNames(input: StageNames): Promise<StageNames> {
  assertLocalWriteAllowed();
  const stageNames = JSON.parse(JSON.stringify(validateStageNames(input)));
  await db.appSetting.upsert({ where: { id: 1 }, create: { id: 1, stageNames }, update: { stageNames } });
  revalidatePath("/", "layout");
  return stageNames as StageNames;
}
