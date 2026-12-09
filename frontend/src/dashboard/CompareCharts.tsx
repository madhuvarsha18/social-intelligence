import type { ComparedBrand } from "../api";
import { SentimentBar, sumCounts } from "./SentimentBar";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

const displayName = (brand: ComparedBrand) => (brand.isClient ? `${brand.name} (you)` : brand.name);

export function ReachChart({ brands }: { brands: ComparedBrand[] }) {
  const max = Math.max(1, ...brands.map((brand) => brand.reach));
  return (
    <section className="card">
      <h3>Audience reach</h3>
      <p className="muted">Views, likes and comments on the posts collected for each brand.</p>
      <ul className="ranked wide">
        {brands.map((brand) => (
          <li key={brand.id} title={`${brand.name}: ${brand.reach.toLocaleString()}`}>
            <span className="label">{displayName(brand)}</span>
            <span className="track">
              <span className={brand.isClient ? "fill you" : "fill peer"} style={{ width: `${(brand.reach / max) * 100}%` }} />
            </span>
            <span className="count">{compact.format(brand.reach)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SentimentCompare({ brands }: { brands: ComparedBrand[] }) {
  return (
    <section className="card">
      <h3>Sentiment by brand</h3>
      <p className="muted">
        <i className="swatch positive" />Positive <i className="swatch neutral" />Neutral <i className="swatch negative" />Negative
      </p>
      <ul className="splatforms wide">
        {brands.map((brand) => (
          <li key={brand.id}>
            <span className="label">{displayName(brand)}</span>
            {sumCounts(brand.sentiment) === 0 ? <span className="muted">no data</span> : <SentimentBar counts={brand.sentiment} />}
            <span className="count" title="Posts and comments labelled">n={sumCounts(brand.sentiment)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
