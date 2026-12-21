import type { Analysis, Post } from "./api";
import { platformId, platformInfo } from "./platform";

export const ENGAGEMENT = [
  { key: "comments", label: "Comments", icon: "comments" },
  { key: "likes", label: "Likes", icon: "likes" },
  { key: "views", label: "Views", icon: "views" },
] as const;

type Metric = (typeof ENGAGEMENT)[number]["key"];
type Engagement = Partial<Record<Metric, number>>;

export interface SourceStats {
  platform: string;
  posts?: number;
  engagement: Engagement;
}

export interface MonthlySeries {
  months: { month: string; counts: Map<string, number> }[];
  platforms: string[];
  olderCount: number;
  undatedCount: number;
}

function availableNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function engagementFor(record: Pick<Post, "platform" | "reportedMetrics"> & Partial<Engagement>): Engagement {
  const value = (key: Metric) => record.reportedMetrics && !record.reportedMetrics.includes(key) ? undefined : availableNumber(record[key]);
  return {
    comments: value("comments"),
    likes: value("likes"),
    // Older Reddit records store a zero in the required views field.
    views: platformInfo(record.platform).views === "unavailable" ? undefined : value("views"),
  };
}

export function sumAvailable(values: (number | undefined)[]): number | undefined {
  const reported = values.filter((value) => value !== undefined);
  return reported.length ? reported.reduce((sum, value) => sum + value, 0) : undefined;
}

export function dashboardData(analysis: Analysis) {
  const sources = new Map<string, SourceStats>();
  function addSource(rawPlatform: string) {
    const platform = platformId(rawPlatform);
    if (!sources.has(platform)) sources.set(platform, { platform, engagement: {} });
    return platform;
  }

  for (const summary of analysis.platforms) {
    const platform = addSource(summary.platform);
    const posts = availableNumber(summary.posts);
    sources.set(platform, {
      platform,
      posts: posts !== undefined && posts >= 0 ? posts : undefined,
      engagement: engagementFor(summary),
    });
  }
  analysis.sources?.forEach(({ platform, isSuccessful, relevancePending }) => {
    const id = platformId(platform);
    // The backend's complete platform aggregation omits platforms with no stored posts.
    if (!sources.has(id)) sources.set(id, { platform: id, posts: isSuccessful && !relevancePending ? 0 : undefined, engagement: {} });
  });
  analysis.recentPosts.forEach(({ platform }) => addSource(platform));
  analysis.insights.topPosts.forEach(({ platform }) => addSource(platform));

  const { months, ...dateCounts } = analysis.insights.trends.timeline;
  const verifiedPlatforms = new Set(analysis.platforms.filter(({ posts }) => posts > 0).map(({ platform }) => platformId(platform)));
  const chartPlatforms = new Set<string>();
  const chartMonths = months.map(({ month, ...platformCounts }) => {
    const counts = new Map<string, number>();
    for (const [name, value] of Object.entries(platformCounts)) {
      const count = availableNumber(value);
      if (count === undefined || count < 0) continue;
      const id = platformId(name);
      if (!verifiedPlatforms.has(id)) continue;
      const platform = addSource(id);
      chartPlatforms.add(platform);
      counts.set(platform, count);
    }
    return { month, counts };
  });

  const rows = [...sources.values()];
  const emptySample = analysis.platforms.length === 0 && (analysis.relevance?.hasCollection ?? true)
    && (analysis.sources === undefined || analysis.sources.some(({ isSuccessful, relevancePending }) => isSuccessful && !relevancePending))
    && analysis.recentPosts.length === 0 && analysis.insights.topPosts.length === 0
    && dateCounts.olderCount === 0 && dateCounts.undatedCount === 0
    && chartMonths.every(({ counts }) => [...counts.values()].every((count) => count === 0));
  return {
    sources: rows,
    mentions: sumAvailable(rows.map((row) => row.posts)) ?? (emptySample ? 0 : undefined),
    timeline: { ...dateCounts, months: chartMonths, platforms: [...chartPlatforms] } satisfies MonthlySeries,
  };
}
