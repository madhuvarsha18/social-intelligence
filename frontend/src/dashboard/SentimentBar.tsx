import type { SentimentCounts } from "../api";

export const SENTIMENT_LEVELS = [
  { key: "positive", label: "Positive" },
  { key: "neutral", label: "Neutral" },
  { key: "negative", label: "Negative" },
] as const;

export const sumCounts = (counts: SentimentCounts) => counts.positive + counts.neutral + counts.negative;
export const percentOf = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));

export function SentimentKey() {
  return (
    <ul className="sentiment-key muted" aria-label="Sentiment categories">
      {SENTIMENT_LEVELS.map(({ key, label }) => <li key={key}><i className={`swatch ${key}`} aria-hidden="true" />{label}</li>)}
    </ul>
  );
}

export function SentimentBar({ counts }: { counts: SentimentCounts }) {
  const total = sumCounts(counts);
  const values = SENTIMENT_LEVELS.map(({ key, label }) => ({
    key, label, count: counts[key], detail: `${counts[key].toLocaleString()} (${percentOf(counts[key], total)}%)`,
  }));
  return (
    <div className="sbar" role="img" tabIndex={0}
      aria-label={values.map(({ label, detail }) => `${label} ${detail}`).join(", ")}>
      <span className="sbar-track" aria-hidden="true">
        {values.filter(({ count }) => count > 0).map(({ key, count }) => (
          <span key={key} className={`seg ${key}`} style={{ flexGrow: count }} />
        ))}
      </span>
      <span className="sbar-tip" aria-hidden="true">
        {values.map(({ key, label, detail }) => (
          <span key={key}><span><i className={`swatch ${key}`} />{label}</span><b className="numeric">{detail}</b></span>
        ))}
      </span>
    </div>
  );
}
