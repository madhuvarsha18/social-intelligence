import { z } from "zod";
import type { MonidClient } from "./monid.client";
import { reportedMetrics, type CollectedPost } from "./post.types";

const redditPostSchema = z.object({
  id: z.string(),
  url: z.string(),
  title: z.string().nullish(),
  text: z.string().nullish(),
  subreddit: z.string().nullish(),
  likes: z.number().nullish(),
  comments: z.number().nullish(),
  postedAt: z.coerce.date().catch(new Date(0)),
});

const redditOutputSchema = z.object({ posts: z.array(redditPostSchema) });

export function toCollectedPosts(output: unknown): CollectedPost[] {
  if (output === null) {
    return [];
  }
  return redditOutputSchema.parse(output).posts.map((post) => ({
    platform: "reddit",
    externalId: post.id,
    url: post.url,
    title: post.title ?? "",
    text: post.text ?? "",
    community: post.subreddit ?? "",
    likes: post.likes ?? 0,
    comments: post.comments ?? 0,
    views: 0,
    reportedMetrics: reportedMetrics(post),
    postedAt: post.postedAt,
  }));
}

/** The free tier returns at most 10 posts from the last month, so this is a sample. */
export async function searchRedditPosts(client: MonidClient, query: string): Promise<CollectedPost[]> {
  const output = await client.runFree("redditSearch", { query, limit: 10 });
  return toCollectedPosts(output);
}
