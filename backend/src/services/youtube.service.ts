import { z } from "zod";
import type { MonidClient } from "./monid.client";
import { reportedMetrics, type CollectedPost } from "./post.types";

const youtubeVideoSchema = z.object({
  id: z.string(),
  url: z.string(),
  title: z.string().nullish(),
  text: z.string().nullish(),
  description: z.string().nullish(),
  channelId: z.string().nullish(),
  channelHandle: z.string().nullish(),
  channelName: z.string().nullish(),
  channel: z.object({ id: z.string().nullish(), handle: z.string().nullish(), name: z.string().nullish() }).optional().catch(undefined),
  likes: z.number().nullish(),
  comments: z.number().nullish(),
  views: z.number().nullish(),
  postedAt: z.coerce.date().catch(new Date(0)),
});

const youtubeOutputSchema = z.object({ videos: z.array(youtubeVideoSchema) });

export function toVideoPosts(output: unknown): CollectedPost[] {
  if (output === null) {
    return [];
  }
  return youtubeOutputSchema.parse(output).videos.map((video) => ({
    platform: "youtube",
    externalId: video.id,
    url: video.url,
    title: video.title ?? "",
    text: video.description || video.text || "",
    providerAccounts: [video.channelId, video.channelHandle, video.channel?.id, video.channel?.handle].filter((value): value is string => Boolean(value)),
    community: "",
    likes: video.likes ?? 0,
    comments: video.comments ?? 0,
    views: video.views ?? 0,
    reportedMetrics: reportedMetrics(video),
    postedAt: video.postedAt,
  }));
}

/** The free tier returns at most 10 videos by relevance, of any age. */
export async function searchYoutubeVideos(client: MonidClient, query: string): Promise<CollectedPost[]> {
  const output = await client.runFree("youtubeSearch", { query: query.slice(0, 200), limit: 10 });
  return toVideoPosts(output);
}
