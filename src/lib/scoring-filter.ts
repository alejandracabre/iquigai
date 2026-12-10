import { db } from "@/lib/db";
import { scoringLines, type ScoringFilter } from "@/lib/match";

export async function readScoringFilter(): Promise<ScoringFilter> {
  const row = await db.syncState.findUnique({ where: { id: 1 }, select: { scoreTitles: true, scorePlaces: true } });
  return {
    titles: scoringLines(row?.scoreTitles),
    places: scoringLines(row?.scorePlaces),
  };
}

export function scoringText(lines: string[]): string {
  return lines.join("\n");
}
