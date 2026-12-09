import { SENTIMENTS, type Sentiment } from "../models/Sentiment";

const EXAMPLE_COUNT = 3;
const EXAMPLE_LENGTH = 220;

export type SentimentCounts = Record<Sentiment, number>;

interface CountRow {
  platform: string;
  sentiment: string;
  count: number;
}

interface Example {
  platform: string;
  text: string;
  url: string;
  likes: number;
  kind: "post" | "comment";
}

const emptyCounts = (): SentimentCounts => ({ positive: 0, neutral: 0, negative: 0 });
const isSentiment = (value: string): value is Sentiment => (SENTIMENTS as readonly string[]).includes(value);

/** Totals overall and per platform, from counts grouped by platform and sentiment. */
export function summariseSentimentCounts(rows: CountRow[]) {
  const total = emptyCounts();
  const byPlatform = new Map<string, SentimentCounts>();
  for (const { platform, sentiment, count } of rows) {
    if (!isSentiment(sentiment)) {
      continue;
    }
    total[sentiment] += count;
    const counts = byPlatform.get(platform) ?? emptyCounts();
    counts[sentiment] += count;
    byPlatform.set(platform, counts);
  }
  return {
    total,
    byPlatform: [...byPlatform]
      .map(([platform, counts]) => ({ platform, ...counts }))
      .sort((a, b) => a.platform.localeCompare(b.platform)),
  };
}

/** Most-liked first, with long text shortened for display. */
export function pickExamples(examples: Example[]) {
  return [...examples]
    .sort((a, b) => b.likes - a.likes)
    .slice(0, EXAMPLE_COUNT)
    .map((example) => ({
      ...example,
      text: example.text.length > EXAMPLE_LENGTH ? `${example.text.slice(0, EXAMPLE_LENGTH)}…` : example.text,
    }));
}
