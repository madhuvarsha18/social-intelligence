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

export function engagementFor(record: Pick<Post, "platform"> & Partial<Engagement>): Engagement {
  return {
    comments: availableNumber(record.comments),
    likes: availableNumber(record.likes),
    // Older Reddit records store a zero in the required views field.
    views: platformInfo(record.platform).views === "unavailable" ? undefined : availableNumber(record.views),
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
  analysis.sources?.forEach(({ platform }) => addSource(platform));
  analysis.recentPosts.forEach(({ platform }) => addSource(platform));
  analysis.insights.topPosts.forEach(({ platform }) => addSource(platform));

  const { months, ...dateCounts } = analysis.insights.trends.timeline;
  const observed = new Set(months.flatMap(({ month: _month, ...counts }) =>
    Object.entries(counts).flatMap(([name, count]) => count > 0 ? [platformId(name)] : []),
  ));
  const chartPlatforms = new Set<string>();
  const chartMonths = months.map(({ month, ...platformCounts }) => {
    const counts = new Map<string, number>();
    for (const [name, value] of Object.entries(platformCounts)) {
      const count = availableNumber(value);
      if (count === undefined || count < 0) continue;
      const id = platformId(name);
      if (!sources.has(id) && !observed.has(id)) continue;
      const platform = addSource(id);
      chartPlatforms.add(platform);
      counts.set(platform, count);
    }
    return { month, counts };
  });

  const rows = [...sources.values()];
  const emptySample = analysis.platforms.length === 0
    && analysis.recentPosts.length === 0 && analysis.insights.topPosts.length === 0
    && dateCounts.olderCount === 0 && dateCounts.undatedCount === 0
    && chartMonths.every(({ counts }) => [...counts.values()].every((count) => count === 0));
  return {
    sources: rows,
    mentions: sumAvailable(rows.map((row) => row.posts)) ?? (emptySample ? 0 : undefined),
    timeline: { ...dateCounts, months: chartMonths, platforms: [...chartPlatforms] } satisfies MonthlySeries,
  };
}
