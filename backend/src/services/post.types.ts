import type { NewSocialPost } from "../models/SocialPost";

export type CollectedPost = Omit<NewSocialPost, "brandId"> & { providerAccounts?: string[] };

export const reportedMetrics = (metrics: { likes?: number | null; comments?: number | null; views?: number | null }) =>
  (["likes", "comments", "views"] as const).filter((key) => typeof metrics[key] === "number");
