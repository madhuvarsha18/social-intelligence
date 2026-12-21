import type { Types } from "mongoose";
import { labelItems } from "./llm.labeller";
import type { OpenRouterClient } from "./openrouter.client";

const BATCH_SIZE = 25;

export interface LabelJob<T extends string> {
  client: OpenRouterClient;
  system: string;
  allowed: readonly T[];
  items: { _id: Types.ObjectId; text: string; fingerprint?: string }[];
  save: (updates: { id: Types.ObjectId; label: T; fingerprint?: string }[]) => Promise<void>;
}

/** Labels items in batches and saves each batch; returns how many got a label. */
export async function labelPending<T extends string>(job: LabelJob<T>): Promise<number> {
  let labelled = 0;
  for (let start = 0; start < job.items.length; start += BATCH_SIZE) {
    const batch = job.items.slice(start, start + BATCH_SIZE);
    const labels = await labelItems(job.client, job.system, job.allowed, batch.map((item) => item.text));
    const updates = batch.flatMap((item, index) => (labels[index] ? [{ id: item._id, label: labels[index]!, fingerprint: item.fingerprint }] : []));
    await job.save(updates);
    labelled += updates.length;
  }
  return labelled;
}
