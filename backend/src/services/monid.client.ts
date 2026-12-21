import { logger } from "../config/logger";
import { AppError } from "../utils/app-error";
import { providerDeadline } from "./provider-budget";

/** Only these $0 endpoints may be called. Adding a paid one needs the owner's approval. */
export const FREE_ENDPOINTS = {
  redditSearch: { provider: "sft", endpoint: "/free/reddit/search" },
  youtubeSearch: { provider: "sft", endpoint: "/free/youtube/search" },
  redditComments: { provider: "sft", endpoint: "/free/reddit/comments" },
  youtubeComments: { provider: "sft", endpoint: "/free/youtube/comments" },
  newsSearch: { provider: "tinyfish", endpoint: "/free/search" },
  webFetch: { provider: "tinyfish", endpoint: "/free/fetch" },
} as const;

export type FreeEndpointKey = keyof typeof FREE_ENDPOINTS;

interface MonidRun {
  runId: string;
  status: string;
  reason?: string;
  output?: unknown;
  providerResponse?: { httpStatus?: number; error?: unknown };
}

export interface MonidClientOptions {
  apiKey: string;
  baseUrl?: string;
  pollIntervalMs?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

const IN_PROGRESS = new Set(["READY", "RUNNING", "STOPPING"]);

export class MonidClient {
  private readonly options: Required<MonidClientOptions>;

  constructor(options: MonidClientOptions) {
    this.options = {
      baseUrl: "https://api.monid.ai",
      pollIntervalMs: 3000,
      timeoutMs: 25_000,
      fetchImpl: fetch,
      ...options,
    };
  }

  /** Swaps the key at runtime, e.g. after it is changed in Settings. */
  setApiKey(apiKey: string): void {
    this.options.apiKey = apiKey;
  }

  /** Runs a free endpoint and returns its output, or null when the provider found nothing. */
  async runFree(key: FreeEndpointKey, body: Record<string, unknown>): Promise<unknown> {
    return this.run(key, { body });
  }

  /** Same as runFree for endpoints that read their input from the URL query. */
  async runFreeQuery(key: FreeEndpointKey, queryParams: Record<string, unknown>): Promise<unknown> {
    return this.run(key, { queryParams });
  }

  private async run(key: FreeEndpointKey, input: Record<string, unknown>): Promise<unknown> {
    const payload = { ...FREE_ENDPOINTS[key], input, maxCost: 0 };
    const deadline = providerDeadline(this.options.timeoutMs);
    let run = await this.request("/v1/run", { method: "POST", body: JSON.stringify(payload) }, deadline);
    run = await this.waitForCompletion(run, deadline);
    return this.readOutput(run, key);
  }

  private async waitForCompletion(initialRun: MonidRun, deadline: number): Promise<MonidRun> {
    let run = initialRun;
    while (IN_PROGRESS.has(run.status)) {
      if (Date.now() > deadline) {
        throw new AppError(504, `Monid run ${run.runId} did not finish in time`);
      }
      await new Promise((resolve) => setTimeout(resolve, Math.min(this.options.pollIntervalMs, deadline - Date.now())));
      run = await this.request(`/v1/runs/${encodeURIComponent(run.runId)}`, { method: "GET" }, deadline);
    }
    return run;
  }

  private readOutput(run: MonidRun, key: FreeEndpointKey): unknown {
    if (run.status !== "COMPLETED") {
      throw new AppError(502, `Monid run ${run.status}: ${run.reason ?? "no reason given"}`);
    }
    const httpStatus = run.providerResponse?.httpStatus ?? 200;
    if (httpStatus === 404) {
      return null;
    }
    if (httpStatus >= 300) {
      logger.warn({ key, runId: run.runId, status: httpStatus }, "provider refused");
      throw new AppError(502, `Data provider returned ${httpStatus} for ${key}`);
    }
    return run.output;
  }

  private async request(path: string, init: RequestInit, deadline: number): Promise<MonidRun> {
    if (!this.options.apiKey) throw new AppError(503, "Monid API key is not set. Add it in Settings.");
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new AppError(504, "Monid request exceeded its time budget");
    const response = await this.options.fetchImpl(`${this.options.baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.options.apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(remaining),
    });
    if (response.status === 404) {
      const run = (await response.json().catch(() => null)) as MonidRun | null;
      if (run?.providerResponse?.httpStatus === 404) {
        return run; // the provider found nothing; readOutput turns this into "no results"
      }
      logger.warn({ path, status: 404 }, "monid request failed");
      throw new AppError(502, "Monid request failed with status 404");
    }
    if (!response.ok) {
      logger.warn({ status: response.status }, "monid request failed");
      throw new AppError(502, `Monid request failed with status ${response.status}`);
    }
    return (await response.json()) as MonidRun;
  }
}
