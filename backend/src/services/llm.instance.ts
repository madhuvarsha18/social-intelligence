import { OpenRouterClient } from "./openrouter.client";

/**
 * Null when AI is switched off or no key is configured; callers skip their AI step instead of failing.
 * A live binding: settings.service reassigns it when the toggle or key changes.
 */
export let llmClient: OpenRouterClient | null = null;
let configured: { apiKey: string; model: string } | null = null;

export function configureLlm(next: { apiKey: string; model: string } | null): void {
  if (!next) {
    llmClient = null;
    configured = null;
    return;
  }
  if (configured?.apiKey === next.apiKey && configured.model === next.model) return; // keep auth back-off state
  llmClient = new OpenRouterClient(next);
  configured = { ...next };
}
