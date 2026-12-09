import type { NewSocialPost } from "../models/SocialPost";

export type CollectedPost = Omit<NewSocialPost, "brandId">;
