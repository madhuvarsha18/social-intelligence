import type { Platform } from "../models/SocialPost";

export interface InsightPost {
  platform: Platform;
  title: string;
  text: string;
  community: string;
  likes: number;
  comments: number;
  postedAt: Date;
}

const MONTH_COUNT = 12;
const TOP_COUNT = 8;
const MIN_POSTS_PER_TERM = 2;
const WORD_PATTERN = /\p{L}[\p{L}\p{M}']{2,}/gu;
const PLACEHOLDER_PATTERN = /\[(link|email|phone|user)\]/g;
const STOP_WORDS = new Set(
  ("the and for are but not you all any can had her was one our out has have this that with from they them their " +
    "there here what when where which who why how will would could should about into over than then also just " +
    "like get got its it's i'm i've don't been being were more most some such only other very your yours his she him " +
    "does did doing because while after before again each few both same too own now new may might must let " +
    "video videos watch subscribe channel follow please www com https http youtube reddit shorts").split(" "),
);

const monthKey = (date: Date) => date.toISOString().slice(0, 7);

/** Counts posts per month and platform for the last 12 months; anything earlier is counted as older. */
export function buildTimeline(posts: InsightPost[], now: Date) {
  const months = Array.from({ length: MONTH_COUNT }, (_, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTH_COUNT - 1 - index), 1));
    return { month: monthKey(date), reddit: 0, youtube: 0, instagram: 0, twitter: 0 };
  });
  const byMonth = new Map(months.map((entry) => [entry.month, entry]));
  let olderCount = 0;
  let undatedCount = 0;
  for (const post of posts) {
    const entry = byMonth.get(monthKey(post.postedAt));
    if (post.postedAt.getTime() === 0) {
      undatedCount += 1; // a missing source date was saved as the Unix epoch
    } else if (entry) {
      entry[post.platform] += 1;
    } else if (monthKey(post.postedAt) < months[0].month) {
      olderCount += 1;
    }
  }
  return { months, olderCount, undatedCount };
}

function rankCounts(counts: Map<string, number>) {
  return [...counts]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, TOP_COUNT);
}

function extractWords(text: string): string[] {
  return text.replace(PLACEHOLDER_PATTERN, " ").toLowerCase().match(WORD_PATTERN) ?? [];
}

/** Words found in the most posts, leaving out common words and the searched name itself. */
export function findFrequentTerms(posts: InsightPost[], searchQuery: string) {
  const excluded = new Set(extractWords(searchQuery));
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const word of new Set(extractWords(`${post.title} ${post.text}`))) {
      if (!STOP_WORDS.has(word) && !excluded.has(word)) {
        counts.set(word, (counts.get(word) ?? 0) + 1);
      }
    }
  }
  return rankCounts(counts).filter((term) => term.count >= MIN_POSTS_PER_TERM);
}

export function findTopCommunities(posts: InsightPost[]) {
  const counts = new Map<string, number>();
  for (const { community } of posts) {
    if (community) {
      counts.set(community, (counts.get(community) ?? 0) + 1);
    }
  }
  return rankCounts(counts);
}

/** Posts that drew the most likes and comments. */
export function rankByEngagement<T extends InsightPost>(posts: T[]): T[] {
  return [...posts].sort((a, b) => b.likes + b.comments - (a.likes + a.comments)).slice(0, TOP_COUNT);
}
