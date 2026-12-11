"use server";

import { revalidatePath } from "next/cache";
import { assertLocalWriteAllowed } from "@/lib/database-host";
import { db } from "@/lib/db";

// Shows or hides Company fit. The scores stay saved either way.
export async function saveShowCompanyFit(show: boolean) {
  assertLocalWriteAllowed();
  const showCompanyFit = show === true;
  await db.appSetting.upsert({ where: { id: 1 }, create: { id: 1, showCompanyFit }, update: { showCompanyFit } });
  revalidatePath("/", "layout");
}
