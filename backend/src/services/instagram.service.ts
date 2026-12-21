import { z } from "zod";
import { env } from "../config/env";
import type { CollectedComment } from "./comment.collectors";
import type { Platform } from "../models/SocialPost";
import type { OpenhandleClient } from "./openhandle.client";
import { reportedMetrics, type CollectedPost } from "./post.types";

const POST_LIMIT = 10;
const COMMENT_LIMIT = 20;

const metricsSchema = z.object({
  likes: z.number().nullish(),
  comments: z.number().nullish(),
  replies: z.number().nullish(), // X reports replies instead of comments
  views: z.number().nullish(),
});

const postSchema = z.object({
  id: z.union([z.string().trim().min(1), z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).transform(String)]),
  url: z.string().nullish(),
  code: z.string().nullish(),
  text: z.string().nullish(),
  caption: z.string().nullish().catch(undefined), // Current API uses an object for caption metadata.
  description: z.string().nullish(),
  username: z.string().nullish(),
  author: z.object({ username: z.string().nullish(), handle: z.string().nullish() }).optional().catch(undefined),
  user: z.object({ username: z.string().nullish(), handle: z.string().nullish() }).optional().catch(undefined),
  metrics: metricsSchema.nullish(),
  createdAt: z.string().nullish(),
});

const commentSchema = z.object({
  id: z.coerce.string(),
  text: z.string().nullish(),
  createdAt: z.string().nullish(),
  metrics: z.object({ likes: z.number().nullish() }).nullish(),
});

const envelope = <T extends z.ZodTypeAny>(item: T) => z.object({ data: z.array(item) });

/** "Nike Air" becomes "nikeair": Instagram hashtags are a single lowercase alphanumeric word. */
export function toHashtag(query: string): string {
  return query.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** Accepts a shortcode or an instagram.com/p|reel/<code> URL. */
export function toPostIdentifier(urlOrCode: string): string {
  return /\/(?:p|reel|tv)\/([^/?#]+)/.exec(urlOrCode)?.[1] ?? urlOrCode;
}

/** Shared by every Openhandle platform: posts and comments use the same envelope. */
export function toOpenhandlePosts(output: unknown, platform: Platform, fallbackUrl: (id: string, code?: string | null) => string): CollectedPost[] {
  if (output === null) {
    return [];
  }
  const rows = envelope(z.unknown()).parse(output).data;
  const posts = rows.flatMap((row) => {
    const parsed = postSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
  if (rows.length && !posts.length) throw new Error("Openhandle returned no readable posts");
  return posts.slice(0, POST_LIMIT).map((post) => ({
    platform,
    externalId: post.id,
    url: post.url?.trim() || fallbackUrl(post.id, post.code),
    title: "",
    text: post.text || post.caption || post.description || "",
    providerAccounts: [post.username, post.author?.username, post.author?.handle, post.user?.username, post.user?.handle,
      platform === "twitter" ? /^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/([^/]+)\/status\//i.exec(post.url ?? "")?.[1] : undefined,
    ].filter((value): value is string => Boolean(value)),
    community: "",
    likes: post.metrics?.likes ?? 0,
    comments: post.metrics?.comments ?? post.metrics?.replies ?? 0,
    views: post.metrics?.views ?? 0,
    reportedMetrics: reportedMetrics({ ...post.metrics, comments: post.metrics?.comments ?? post.metrics?.replies }),
    postedAt: Number.isFinite(Date.parse(post.createdAt ?? "")) ? new Date(post.createdAt!) : new Date(0),
  }));
}

export const toInstagramPosts = (output: unknown) =>
  toOpenhandlePosts(output, "instagram", (_id, code) => (code ? `https://www.instagram.com/p/${code}/` : ""));

export function toInstagramComments(output: unknown): CollectedComment[] {
  if (output === null) {
    return [];
  }
  return envelope(commentSchema)
    .parse(output)
    .data.filter((comment) => comment.text?.trim())
    .slice(0, COMMENT_LIMIT)
    .map((comment) => ({
      externalId: comment.id,
      text: comment.text ?? "",
      likes: comment.metrics?.likes ?? 0,
      postedAt: new Date(comment.createdAt ?? 0),
    }));
}

/** One request per brand: recent posts under the brand's hashtag. */
export async function searchInstagramPosts(client: OpenhandleClient, query: string, onFetched?: (count: number) => void): Promise<CollectedPost[]> {
  const hashtag = toHashtag(query);
  if (!hashtag) {
    return [];
  }
  const output = await client.get(`/instagram/hashtags/${encodeURIComponent(hashtag)}/posts`, {
    freshness: env.OPENHANDLE_FRESHNESS,
    sort: "recent",
  });
  onFetched?.(openhandlePageSize(output));
  return toInstagramPosts(output);
}

export function openhandlePageSize(output: unknown): number {
  const page = envelope(z.unknown()).safeParse(output);
  return page.success ? page.data.data.length : 0;
}

export async function fetchInstagramComments(client: OpenhandleClient, url: string): Promise<CollectedComment[]> {
  const output = await client.get(`/instagram/posts/${encodeURIComponent(toPostIdentifier(url))}/comments`, {
    freshness: env.OPENHANDLE_FRESHNESS,
  });
  return toInstagramComments(output);
}
