"use server";

import { assertLocalWriteAllowed } from "@/lib/database-host";
import { db } from "@/lib/db";
import { isPipeline } from "@/lib/constants";
import { mergeSavedSorts, type BoardSortPrefs } from "@/lib/column-sort";

// Saves one pipeline's column sorts in settings. null resets that pipeline.
export async function saveBoardSort(pipeline: string, value: unknown): Promise<BoardSortPrefs> {
  assertLocalWriteAllowed();
  if (!isPipeline(pipeline)) throw new Error("Unknown pipeline.");
  const row = await db.appSetting.findUnique({ where: { id: 1 }, select: { boardSort: true } });
  const prefs = mergeSavedSorts(row?.boardSort, pipeline, value);
  const boardSort = JSON.parse(JSON.stringify(prefs));
  await db.appSetting.upsert({ where: { id: 1 }, create: { id: 1, boardSort }, update: { boardSort } });
  return prefs;
}
