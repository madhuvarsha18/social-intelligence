import type { ComplaintTheme, Post, Quote, Sentiment } from "../api";
import { formatShare, isWebLink } from "../format";
import { PlatformLabel } from "../PlatformLabel";
import { Donut } from "./Donut";
import { RankedBars } from "./RankedBars";
import { SENTIMENT_LEVELS, SentimentBar, sumCounts } from "./SentimentBar";

function Voices({ title, examples, tone }: { title: string; examples: Quote[]; tone: "positive" | "negative" }) {
  return (
    <section className="card">
      <h3><i className={`swatch ${tone}`} aria-hidden="true" />{title}</h3>
      {examples.length === 0 && <p className="panel-empty">No representative feedback available.</p>}
      <ul className="voices">
        {examples.map((example, index) => (
          <li key={`${example.url}-${index}`}>
            <blockquote>{example.text}</blockquote>
            <div className="voice-meta muted">
              <PlatformLabel platform={example.platform} badge />
              <span>{example.kind}</span>
              {isWebLink(example.url) && <a href={example.url} target="_blank" rel="noreferrer">Original source ↗</a>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SentimentCard({ sentiment, concerns = [], recentPosts = [], compact = false }: {
  sentiment?: Sentiment;
  concerns?: ComplaintTheme[];
  recentPosts?: Post[];
  compact?: boolean;
}) {
  const total = sentiment ? sumCounts(sentiment.total) : undefined;
  const distribution = (
    <section className="card sentiment-distribution">
      <h3>{compact ? "Sentiment overview" : "Sentiment distribution"}</h3>
      <p className="muted">Classified posts and comments</p>
      <div className="sentiment-summary">
        <Donut label="Classified" total={total} segments={SENTIMENT_LEVELS.map(({ key }) => ({
          id: key, value: sentiment?.total[key], color: `var(--${key})`,
        }))} />
        <dl className="sentiment-legend">
          {SENTIMENT_LEVELS.map(({ key, label }) => (
            <div key={key}>
              <dt><i className={`swatch ${key}`} aria-hidden="true" />{label}</dt>
              <dd className="numeric" title={sentiment?.total[key].toLocaleString()}>
                {total && sentiment ? formatShare.format(sentiment.total[key] / total) : "—"}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      {!total && <p className="muted">No classified feedback available.</p>}
      {!compact && recentPosts.length > 0 && (
        <p className="muted sentiment-sample">
          {recentPosts.filter((post) => !post.sentiment).length} of {recentPosts.length} recent posts have no sentiment label.
        </p>
      )}
    </section>
  );

  if (compact || !sentiment) return distribution;
  return (
    <>
      <div className="pair">
        {distribution}
        <section className="card">
          <h3>Sentiment by platform</h3>
          <p className="muted">Share of positive, neutral and negative classifications</p>
          {sentiment.byPlatform.length > 0 ? (
            <ul className="splatforms">
              {sentiment.byPlatform.map(({ platform, ...counts }) => (
                <li key={platform}><PlatformLabel platform={platform} /><SentimentBar counts={counts} />
                  <span className="numeric count">{sumCounts(counts).toLocaleString()}</span></li>
              ))}
            </ul>
          ) : <p className="panel-empty">No platform-level classifications available.</p>}
        </section>
      </div>
      <div className="pair">
        <Voices title="Positive feedback" tone="positive" examples={sentiment.positiveExamples} />
        <Voices title="Negative feedback" tone="negative" examples={sentiment.negativeExamples} />
      </div>
      <RankedBars title="Common consumer concerns" note="Counts from categorised complaints"
        items={concerns.map(({ label, count }) => ({ label, count }))} />
    </>
  );
}
