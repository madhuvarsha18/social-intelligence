import { env } from "../config/env";
import { logger } from "../config/logger";
import { AppError } from "../utils/app-error";
import { providerSignal } from "./provider-budget";

const BASE_URL = "https://api.openhandle.dev/v1";
const REQUEST_TIMEOUT_MS = 30_000;

/**
 * Thin Openhandle client. Every call is billable once the 100 free live requests are used,
 * so callers fetch a single page and never paginate.
 */
export class OpenhandleClient {
  constructor(private apiKey: string | undefined) {}

  /** Swaps the key at runtime, e.g. after it is changed in Settings. */
  setApiKey(apiKey: string | undefined): void {
    this.apiKey = apiKey;
  }

  get isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  get mode(): "test" | "live" | "unconfigured" | "unknown" {
    if (!this.apiKey) return "unconfigured";
    if (this.apiKey.startsWith("oh_test_")) return "test";
    return this.apiKey.startsWith("oh_live_") ? "live" : "unknown";
  }

  async get(path: string, params: Record<string, string>): Promise<unknown> {
    if (!this.apiKey) {
      throw new AppError(503, "Openhandle API key is not set. Add it in Settings.");
    }
    if (this.mode === "test") {
      throw new AppError(503, "Openhandle live credentials are required for hospital collection");
    }
    const url = `${BASE_URL}${path}?${new URLSearchParams(params)}`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${this.apiKey}` },
      signal: providerSignal(REQUEST_TIMEOUT_MS),
    });
    if (response.status === 404) {
      return null; // unknown hashtag or post: nothing to collect
    }
    if (!response.ok) {
      logger.warn({ status: response.status }, "openhandle request failed");
      throw new AppError(502, `Openhandle request failed with status ${response.status}`);
    }
    return response.json();
  }
}

export const openhandleClient = new OpenhandleClient(env.OPENHANDLE_API_KEY);
