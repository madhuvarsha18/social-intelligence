import { z } from "zod";
import { COMPETITOR_PROMPT } from "./llm.prompts";
import type { OpenRouterClient } from "./openrouter.client";

const MAX_SUGGESTIONS = 3;
const replySchema = z.object({
  competitors: z.array(z.object({ name: z.string().trim().min(2).max(100), searchQuery: z.string().trim().min(2).max(200) })),
});

/** Reads the model's JSON reply and drops the brand itself and repeats. */
export function parseCompetitors(content: string, brandName: string) {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start < 0 || end < start) {
    return [];
  }
  let json: unknown;
  try {
    json = JSON.parse(content.slice(start, end + 1));
  } catch {
    return [];
  }
  const parsed = replySchema.safeParse(json);
  const seen = new Set([brandName.toLowerCase()]);
  const unique = (parsed.success ? parsed.data.competitors : []).filter((competitor) => {
    const key = competitor.name.toLowerCase();
    return !seen.has(key) && seen.add(key);
  });
  return unique.slice(0, MAX_SUGGESTIONS);
}

export async function suggestCompetitors(client: OpenRouterClient, brandName: string, searchQuery: string) {
  const reply = await client.complete(COMPETITOR_PROMPT, `Brand: ${brandName}\nSearch text: ${searchQuery}`);
  return parseCompetitors(reply, brandName);
}
