// One line per score. Settings, tooltips and the sort menu all use these.
export const SCORE_HELP = {
  match: "Match: how well the job fits your Master CV.",
  lead: "Lead score: whether it's worth your time, from your rules and past choices.",
  fit: "Company fit (optional): a research estimate from industry and stage.",
} as const;

// Hover text for a badge: "Match 72: how well the job fits your Master CV."
export function scoreTip(kind: keyof typeof SCORE_HELP, label: string): string {
  const line = SCORE_HELP[kind];
  return `${label}: ${line.slice(line.indexOf(": ") + 2)}`;
}
