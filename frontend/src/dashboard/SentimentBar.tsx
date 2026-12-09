import type { SentimentCounts } from "../api";

export const SENTIMENT_LEVELS = [
  { key: "positive", label: "Positive" },
  { key: "neutral", label: "Neutral" },
  { key: "negative", label: "Negative" },
] as const;

export const sumCounts = (counts: SentimentCounts) => counts.positive + counts.neutral + counts.negative;
export const percentOf = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));

export function SentimentBar({ counts }: { counts: SentimentCounts }) {
  const total = sumCounts(counts);
  const description = SENTIMENT_LEVELS.map(({ key, label }) => `${label} ${counts[key]}`).join(", ");
  return (
    <div className="sbar" role="img" aria-label={description} title={description} tabIndex={0}>
      {SENTIMENT_LEVELS.map(({ key, label }) =>
        counts[key] > 0 ? (
          <span
            key={key}
            className={`seg ${key}`}
            style={{ flexGrow: counts[key] }}
            title={`${label}: ${counts[key]} (${percentOf(counts[key], total)}%)`}
          />
        ) : null,
      )}
    </div>
  );
}
