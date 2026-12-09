import { env } from "../config/env";
import { OpenRouterClient } from "./openrouter.client";

/** Null when no key is configured; callers skip their AI step instead of failing. */
export const llmClient = env.OPENROUTER_API_KEY
  ? new OpenRouterClient({ apiKey: env.OPENROUTER_API_KEY, model: env.OPENROUTER_MODEL })
  : null;
