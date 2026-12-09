import { z } from "zod";
import { env } from "../config/env";
import type { CollectedComment } from "./comment.collectors";
import type { Platform } from "../models/SocialPost";
import type { OpenhandleClient } from "./openhandle.client";
import type { CollectedPost } from "./post.types";

const POST_LIMIT = 10;
const COMMENT_LIMIT = 20;

const metricsSchema = z.object({
  likes: z.number().nullish(),
  comments: z.number().nullish(),
  replies: z.number().nullish(), // X reports replies instead of comments
  views: z.number().nullish(),
});

const postSchema = z.object({
  id: z.coerce.string(),
  url: z.string().nullish(),
  code: z.string().nullish(),
  text: z.string().nullish(),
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
  return envelope(postSchema).parse(output).data.slice(0, POST_LIMIT).map((post) => ({
    platform,
    externalId: post.id,
    url: post.url ?? fallbackUrl(post.id, post.code),
    title: "",
    text: post.text ?? "",
    community: "",
    likes: post.metrics?.likes ?? 0,
    comments: post.metrics?.comments ?? post.metrics?.replies ?? 0,
    views: post.metrics?.views ?? 0,
    postedAt: new Date(post.createdAt ?? 0),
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
export async function searchInstagramPosts(client: OpenhandleClient, query: string): Promise<CollectedPost[]> {
  const hashtag = toHashtag(query);
  if (!hashtag) {
    return [];
  }
  const output = await client.get(`/instagram/hashtags/${encodeURIComponent(hashtag)}/posts`, {
    freshness: env.OPENHANDLE_FRESHNESS,
    sort: "recent",
  });
  return toInstagramPosts(output);
}

export async function fetchInstagramComments(client: OpenhandleClient, url: string): Promise<CollectedComment[]> {
  const output = await client.get(`/instagram/posts/${encodeURIComponent(toPostIdentifier(url))}/comments`, {
    freshness: env.OPENHANDLE_FRESHNESS,
  });
  return toInstagramComments(output);
}
