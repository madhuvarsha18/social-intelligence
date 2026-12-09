import { z } from "zod";
import type { OpenRouterClient } from "./openrouter.client";

const MAX_ITEM_LENGTH = 600;
const replySchema = z.object({ results: z.array(z.object({ id: z.number().int(), label: z.string() })) });

/** Pulls the JSON out of a reply that may be wrapped in a code fence; unknown labels become null. */
export function parseLabelReply<T extends string>(content: string, itemCount: number, allowed: readonly T[]) {
  const labels: (T | null)[] = Array(itemCount).fill(null);
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start < 0 || end < start) {
    return labels;
  }
  let json: unknown;
  try {
    json = JSON.parse(content.slice(start, end + 1));
  } catch {
    return labels;
  }
  const parsed = replySchema.safeParse(json);
  for (const { id, label } of parsed.success ? parsed.data.results : []) {
    if (id >= 0 && id < itemCount && (allowed as readonly string[]).includes(label)) {
      labels[id] = label as T;
    }
  }
  return labels;
}

/** Returns one label per text, or null where the model gave none or an unknown one. */
export async function labelItems<T extends string>(
  client: OpenRouterClient,
  system: string,
  allowed: readonly T[],
  texts: string[],
) {
  const items = texts.map((text, index) => `${index}. ${text.slice(0, MAX_ITEM_LENGTH).replace(/\s+/g, " ")}`);
  return parseLabelReply(await client.complete(system, items.join("\n")), texts.length, allowed);
}
