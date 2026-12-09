import type { Analysis } from "../api";
import { platformLabel } from "../platform";
import { Discussions } from "./Discussions";
import { KpiTiles } from "./KpiTiles";
import { RankedBars } from "./RankedBars";
import { TimelineChart } from "./TimelineChart";

export function Dashboard({ analysis }: { analysis: Analysis }) {
  const { brand, platforms, insights, recentPosts } = analysis;
  const failed = analysis.sources?.filter((source) => !source.isSuccessful) ?? [];
  return (
    <>
      <h2>{brand.name}</h2>
      {failed.length > 0 && (
        <p className="notice">
          Could not collect from {failed.map((source) => platformLabel(source.platform)).join(", ")} this time.
        </p>
      )}
      {platforms.length === 0 ? (
        <p>No mentions found yet.</p>
      ) : (
        <div className="dashboard">
          <p className="muted">Based on a sample of Reddit posts and YouTube videos collected so far.</p>
          <KpiTiles platforms={platforms} />
          <TimelineChart timeline={insights.timeline} />
          <div className="pair">
            <RankedBars title="Frequent words" note="Mentions containing each word" items={insights.terms} />
            <RankedBars title="Top subreddits" note="Reddit mentions per community" items={insights.communities} prefix="r/" />
          </div>
          <Discussions key={brand._id} topPosts={insights.topPosts} recentPosts={recentPosts} />
        </div>
      )}
    </>
  );
}
