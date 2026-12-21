import type { ComplaintTheme, Post, Quote, Sentiment } from "../api";
import { compactNumber, feedbackExcerpt, formatShare, isWebLink } from "../format";
import { PlatformLabel } from "../PlatformLabel";
import { Donut } from "./Donut";
import { RankedBars } from "./RankedBars";
import { SENTIMENT_LEVELS, SentimentBar, SentimentKey, sumCounts } from "./SentimentBar";

function Voices({ title, examples, tone }: { title: string; examples: Quote[]; tone: "positive" | "negative" }) {
  return (
    <section className="card">
      <h2><i className={`swatch ${tone}`} aria-hidden="true" />{title}</h2>
      {examples.length === 0 && <p className="panel-empty">No representative feedback available.</p>}
      <ul className="voices">
        {examples.map((example, index) => (
          <li key={`${example.url}-${index}`}>
            <blockquote>{feedbackExcerpt(example.text)}</blockquote>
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

export function SentimentCard({ sentiment, concerns = [], recentPosts = [], compact = false, incomplete = false }: {
  sentiment?: Sentiment;
  concerns?: ComplaintTheme[];
  recentPosts?: Post[];
  compact?: boolean;
  incomplete?: boolean;
}) {
  const classified = sentiment ? sumCounts(sentiment.total) : undefined;
  const total = incomplete && classified === 0 ? undefined : classified;
  const distribution = (
    <section className="card sentiment-distribution" data-compact={compact}>
      <h2>{compact ? "Public sentiment" : "Sentiment distribution"}</h2>
      <p className="muted">AI-classified public posts and comments</p>
      <div className="sentiment-summary">
        <Donut label="Classified" total={total} segments={SENTIMENT_LEVELS.map(({ key }) => ({
          id: key, value: sentiment?.total[key], color: `var(--${key})`,
        }))} />
        <dl className="sentiment-legend">
          {SENTIMENT_LEVELS.map(({ key, label }) => (
            <div key={key}>
              <dt><i className={`swatch ${key}`} aria-hidden="true" />{label}</dt>
              <dd className="numeric">
                {total && sentiment ? <>{formatShare.format(sentiment.total[key] / total)} <small className="muted">({compactNumber.format(sentiment.total[key])})</small></> : <span aria-label="Unavailable">—</span>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      {!total && <p className="panel-empty">{incomplete ? "Sentiment coverage is incomplete." : sentiment ? "Insufficient sentiment data." : "Sentiment appears after analysis."}</p>}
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
          <h2>Sentiment by platform</h2>
          <p className="muted">Share of positive, neutral and negative classifications</p>
          {sentiment.byPlatform.some((entry) => sumCounts(entry) > 0) ? (
            <><SentimentKey /><ul className="splatforms">
              {sentiment.byPlatform.map(({ platform, ...counts }) => (
                <li key={platform}><PlatformLabel platform={platform} />
                  {sumCounts(counts) > 0 ? <SentimentBar counts={counts} /> : <span className="muted">No classified items</span>}
                  <span className="numeric count">{sumCounts(counts).toLocaleString()}</span></li>
              ))}
            </ul></>
          ) : <p className="panel-empty">No platform-level classifications available.</p>}
        </section>
      </div>
      <div className="pair">
        <Voices title="Positive feedback" tone="positive" examples={sentiment.positiveExamples} />
        <Voices title="Negative feedback" tone="negative" examples={sentiment.negativeExamples} />
      </div>
      <RankedBars title="Reported concerns" note="Counts from categorised complaints"
        items={concerns.map(({ label, count }) => ({ label, count }))} />
    </>
  );
}
