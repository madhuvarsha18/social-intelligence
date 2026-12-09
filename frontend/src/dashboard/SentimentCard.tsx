import type { Quote, Sentiment as SentimentSummary } from "../api";
import { platformLabel } from "../platform";
import { percentOf, SENTIMENT_LEVELS, SentimentBar, sumCounts } from "./SentimentBar";

function Voices({ title, examples }: { title: string; examples: Quote[] }) {
  return (
    <div>
      <h4>{title}</h4>
      {examples.length === 0 && <p className="muted">None found.</p>}
      <ul className="voices">
        {examples.map((example, index) => (
          <li key={index}>
            <p>“{example.text}”</p>
            <p className="muted">
              {platformLabel(example.platform)} {example.kind} · {example.likes.toLocaleString()} likes ·{" "}
              <a href={example.url} target="_blank" rel="noreferrer">source</a>
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SentimentCard({ sentiment }: { sentiment: SentimentSummary }) {
  const total = sumCounts(sentiment.total);
  if (total === 0) {
    return (
      <section className="card">
        <h3>Sentiment</h3>
        <p className="muted">No sentiment yet. Press Analyse to collect comments and classify them.</p>
      </section>
    );
  }
  return (
    <section className="card">
      <h3>Sentiment</h3>
      <p className="muted">{total.toLocaleString()} posts and comments, labelled by AI. Treat it as a guide, not a count of customers.</p>
      <div className="sstats">
        {SENTIMENT_LEVELS.map(({ key, label }) => (
          <div key={key}>
            <p className="muted"><i className={`swatch ${key}`} />{label}</p>
            <p className="headline">{percentOf(sentiment.total[key], total)}%</p>
            <p className="muted">{sentiment.total[key].toLocaleString()}</p>
          </div>
        ))}
      </div>
      <SentimentBar counts={sentiment.total} />
      <ul className="splatforms">
        {sentiment.byPlatform.map(({ platform, ...counts }) => (
          <li key={platform}>
            <span>{platformLabel(platform)}</span>
            <SentimentBar counts={counts} />
            <span className="count">{sumCounts(counts)}</span>
          </li>
        ))}
      </ul>
      <div className="pair voices-wrap">
        <Voices title="What people like" examples={sentiment.positiveExamples} />
        <Voices title="What people complain about" examples={sentiment.negativeExamples} />
      </div>
    </section>
  );
}
