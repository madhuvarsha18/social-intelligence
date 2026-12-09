import { env } from "../config/env";
import { logger } from "../config/logger";
import { AppError } from "../utils/app-error";

const BASE_URL = "https://api.openhandle.dev/v1";
const REQUEST_TIMEOUT_MS = 30_000;

/**
 * Thin Openhandle client. Every call is billable once the 100 free live requests are used,
 * so callers fetch a single page and never paginate.
 */
export class OpenhandleClient {
  constructor(private readonly apiKey: string | undefined) {}

  get isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  async get(path: string, params: Record<string, string>): Promise<unknown> {
    if (!this.apiKey) {
      throw new AppError(503, "OPENHANDLE_API_KEY is not set");
    }
    const url = `${BASE_URL}${path}?${new URLSearchParams(params)}`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${this.apiKey}` },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (response.status === 404) {
      return null; // unknown hashtag or post: nothing to collect
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      logger.warn({ path, status: response.status, detail: detail.slice(0, 300) }, "openhandle request failed");
      throw new AppError(502, `Openhandle request failed with status ${response.status}`);
    }
    return response.json();
  }
}

export const openhandleClient = new OpenhandleClient(env.OPENHANDLE_API_KEY);
