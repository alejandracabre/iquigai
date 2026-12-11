import { parseBoardSortPrefs, type BoardSortPrefs } from "@/lib/column-sort";

// Column sorts saved in AppSetting. A missing row or column means the defaults.
export async function loadBoardSortPrefs(): Promise<BoardSortPrefs> {
  try {
    const { db } = await import("@/lib/db");
    const row = await db.appSetting.findUnique({ where: { id: 1 }, select: { boardSort: true } });
    return parseBoardSortPrefs(row?.boardSort);
  } catch {
    return {};
  }
}
