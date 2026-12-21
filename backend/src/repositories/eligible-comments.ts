import type { PipelineStage } from "mongoose";
import { accepted } from "../models/Relevance";
import { SocialPostModel } from "../models/SocialPost";

/** All analytics on a comment require a currently accepted parent with the same context. */
export function eligibleComments(match: Record<string, unknown>): PipelineStage[] {
  return [
    { $match: { ...match, ...accepted } },
    {
      $lookup: {
        from: SocialPostModel.collection.name,
        localField: "postId",
        foreignField: "_id",
        let: { parentFingerprint: "$parentFingerprint" },
        pipeline: [
          { $match: { ...accepted, $expr: { $eq: ["$relevance.fingerprint", "$$parentFingerprint"] } } },
          { $project: { _id: 1 } },
        ],
        as: "acceptedParent",
      },
    },
    { $match: { "acceptedParent.0": { $exists: true } } },
    { $unset: "acceptedParent" },
  ];
}

