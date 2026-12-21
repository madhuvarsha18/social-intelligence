import { env } from "../config/env";
import type { CollectedComment } from "./comment.collectors";
import { openhandlePageSize, toInstagramComments, toOpenhandlePosts } from "./instagram.service";
import type { OpenhandleClient } from "./openhandle.client";
import type { CollectedPost } from "./post.types";

/** Accepts a numeric id or an x.com / twitter.com /status/<id> URL. */
export function toTweetId(urlOrId: string): string {
  return /\/status\/(\d+)/.exec(urlOrId)?.[1] ?? urlOrId;
}

export const toTwitterPosts = (output: unknown): CollectedPost[] =>
  toOpenhandlePosts(output, "twitter", (id) => `https://x.com/i/status/${id}`);

/** One request per brand: the latest public posts matching the brand's search query. */
export async function searchTwitterPosts(client: OpenhandleClient, query: string, onFetched?: (count: number) => void): Promise<CollectedPost[]> {
  const output = await client.get("/twitter/search/posts", {
    q: query.slice(0, 200),
    sort: "latest",
    freshness: env.OPENHANDLE_FRESHNESS,
  });
  onFetched?.(openhandlePageSize(output));
  return toTwitterPosts(output);
}

/** Replies share the comment shape used for Instagram. */
export async function fetchTwitterComments(client: OpenhandleClient, url: string): Promise<CollectedComment[]> {
  const output = await client.get(`/twitter/posts/${encodeURIComponent(toTweetId(url))}/comments`, {
    freshness: env.OPENHANDLE_FRESHNESS,
  });
  return toInstagramComments(output);
}
