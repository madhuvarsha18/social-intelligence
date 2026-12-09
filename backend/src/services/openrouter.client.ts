import { logger } from "../config/logger";
import { AppError } from "../utils/app-error";

// Without a cap, OpenRouter reserves the model maximum and can refuse with 402.
const MAX_REPLY_TOKENS = 1200;

export interface OpenRouterOptions {
  apiKey: string;
  model: string;
  fetchImpl?: typeof fetch;
}

export class OpenRouterClient {
  constructor(private readonly options: OpenRouterOptions) {}

  /** Sends one system and one user message and returns the reply text. Prompts are never logged. */
  async complete(system: string, user: string): Promise<string> {
    const response = await (this.options.fetchImpl ?? fetch)("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${this.options.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.options.model,
        temperature: 0,
        max_tokens: MAX_REPLY_TOKENS,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) {
      logger.warn({ status: response.status }, "language model request failed");
      throw new AppError(502, `Language model service returned ${response.status}`);
    }
    const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    return body.choices?.[0]?.message?.content ?? "";
  }
}
