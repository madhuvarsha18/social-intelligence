import { z } from "zod";
import type { MonidClient } from "./monid.client";

const RECENCY_MINUTES = 90 * 24 * 60;
const SOCIAL_DOMAINS = "instagram.com,facebook.com,youtube.com,reddit.com,x.com,twitter.com,linkedin.com";
const PURPOSE = "Find recent news, launches and announcements about a brand";

const outputSchema = z.object({
  results: z.array(
    z.object({
      title: z.string(),
      url: z.string(),
      publisher: z.string().nullish(),
      site_name: z.string().nullish(),
      snippet: z.string().nullish(),
      date: z.string().nullish(),
    }),
  ),
});

export interface CollectedNews {
  url: string;
  title: string;
  publisher: string;
  snippet: string;
  publishedAt?: Date;
}

/** Sources give dates in mixed formats and sometimes none; an unreadable date is left out. */
function readDate(value: string | null | undefined): Date | undefined {
  const date = value ? new Date(value) : undefined;
  return date && !Number.isNaN(date.getTime()) ? date : undefined;
}

export function toNewsItems(output: unknown): CollectedNews[] {
  if (output === null) {
    return [];
  }
  return outputSchema.parse(output).results.map((result) => ({
    url: result.url,
    title: result.title,
    publisher: result.publisher ?? result.site_name ?? "",
    snippet: result.snippet ?? "",
    publishedAt: readDate(result.date),
  }));
}

/** One provider query per qualified hospital name, with a fixed recent-news window. */
export async function searchNews(client: MonidClient, query: string): Promise<CollectedNews[]> {
  const base = { domain_type: "news", recency_minutes: RECENCY_MINUTES, exclude_domains: SOCIAL_DOMAINS, purpose: PURPOSE };
  return toNewsItems(await client.runFreeQuery("newsSearch", { ...base, query }));
}
