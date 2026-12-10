import Anthropic from "@anthropic-ai/sdk";
import { anthropicApiKey } from "@/lib/anthropic-key";
import { AI_PRICES, usageFromApi, type ModelUsage } from "@/lib/ai-prices";

const MODEL = process.env.ANTHROPIC_MODEL || AI_PRICES.model;

export const TIDY_SYSTEM =
  "You reorganize a CV that was copied out of a PDF or Word file. Put it in plain text sections: Summary (only if the CV has one), Experience, Skills, Education, then any other section the CV already has. Keep every fact, date, title, company, number and link exactly as written. Invent nothing and drop nothing. Fix only line breaks and spacing that the copy broke. Where something looks cut off or unclear, write [confirm: what is unclear] instead of guessing. Same language as the CV. No em dashes. Reply with the CV text only.";

export async function tidyCvText(text: string): Promise<{ text: string; usage: ModelUsage }> {
  const apiKey = anthropicApiKey();
  if (!apiKey) throw new Error("AI key missing");
  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 8000,
    system: TIDY_SYSTEM,
    messages: [{ role: "user", content: text.slice(0, 60000) }],
  });
  const out = response.content.map((block) => (block.type === "text" ? block.text : "")).join("\n").trim();
  return { text: out.replace(/—/g, ", "), usage: usageFromApi(response.usage) };
}
