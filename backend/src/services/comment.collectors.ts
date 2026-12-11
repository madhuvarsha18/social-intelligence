import { z } from "zod";
import type { Platform } from "../models/SocialPost";
import { fetchInstagramComments } from "./instagram.service";
import type { MonidClient } from "./monid.client";
import { openhandleClient } from "./openhandle.client";
import { fetchTwitterComments } from "./twitter.service";

const REDDIT_COMMENT_LIMIT = 25;
const YOUTUBE_COMMENT_LIMIT = 20;
const REMOVED_TEXT = new Set(["[deleted]", "[removed]"]);

const outputSchema = z.object({
  comments: z.array(
    z.object({
      id: z.string(),
      text: z.string().nullish(),
      likes: z.number().nullish(),
      postedAt: z.string().nullish(),
    }),
  ),
});

export interface CollectedComment {
  externalId: string;
  text: string;
  likes: number;
  postedAt: Date;
}

/** Keeps only what is needed: the author field in the source data is dropped. */
export function toComments(output: unknown): CollectedComment[] {
  if (output === null) {
    return [];
  }
  return outputSchema
    .parse(output)
    .comments.filter((comment) => comment.text && !REMOVED_TEXT.has(comment.text.trim()))
    .map((comment) => ({
      externalId: comment.id,
      text: comment.text ?? "",
      likes: comment.likes ?? 0,
      postedAt: new Date(comment.postedAt ?? 0),
    }));
}

export async function fetchComments(client: MonidClient, platform: Platform, url: string) {
  if (platform === "instagram") {
    return fetchInstagramComments(openhandleClient, url);
  }
  if (platform === "twitter") {
    return fetchTwitterComments(openhandleClient, url);
  }
  const output =
    platform === "reddit"
      ? await client.runFree("redditComments", { post: url, limit: REDDIT_COMMENT_LIMIT })
      : await client.runFree("youtubeComments", { video: url, limit: YOUTUBE_COMMENT_LIMIT });
  return toComments(output);
}
