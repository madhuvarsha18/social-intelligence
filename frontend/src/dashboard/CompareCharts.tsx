import { useState } from "react";
import { ENGAGEMENT, type SourceStats } from "../analysisData";
import type { ComparedBrand, Competitors } from "../api";
import { compactNumber, formatShare } from "../format";
import { Donut } from "./Donut";
import { SentimentBar, sumCounts } from "./SentimentBar";

function brandColor(brand: ComparedBrand) {
  if (brand.isClient) return "#81B5FF";
  const seed = [...brand.id].reduce((hash, part) => (hash * 31 + part.charCodeAt(0)) % 360, 0);
  return `hsl(${(seed * 137) % 360} 66% 66%)`;
}
export const brandSeries = (brand: ComparedBrand) => ({
  name: brand.isClient ? `${brand.name} (you)` : brand.name,
  color: brandColor(brand),
});

type Metrics = Map<string, SourceStats["engagement"]>;
const reportedMetrics = (metrics: Metrics) => ENGAGEMENT.filter(({ key }) =>
  [...metrics.values()].some((values) => values[key] !== undefined),
);

export function BrandLabel({ brand }: { brand: ComparedBrand }) {
  return <span className="brand-label"><i className="swatch" style={{ background: brandColor(brand) }} aria-hidden="true" />
    {brand.name}{brand.isClient && <small className="muted"> (you)</small>}</span>;
}

const postTotal = (brands: ComparedBrand[]) => brands.reduce((sum, brand) => sum + brand.posts, 0);

export function ShareOfVoice({ brands }: { brands: ComparedBrand[] }) {
  const total = postTotal(brands);
  return (
    <section className="card">
      <h3>Share of collected mentions</h3>
      <p className="muted">Within the comparison sample</p>
      <div className="sentiment-summary">
        <Donut label="Mentions" total={total} segments={brands.map((brand) => ({
          id: brand.id, value: brand.posts, color: brandColor(brand),
        }))} />
        <dl className="sentiment-legend">
          {brands.map((brand) => <div key={brand.id}><dt><BrandLabel brand={brand} /></dt>
            <dd className="numeric" title={brand.posts.toLocaleString()}>{total ? formatShare.format(brand.posts / total) : "—"}</dd></div>)}
        </dl>
      </div>
    </section>
  );
}

function ReachChart({ brands }: { brands: ComparedBrand[] }) {
  const max = Math.max(1, ...brands.map((brand) => brand.reach));
  return (
    <section className="card">
      <h3>Views and interactions</h3>
      <p className="muted">Combined views, likes and comments reported for each brand</p>
      <ul className="ranked compare-bars">
        {brands.map((brand) => (
          <li key={brand.id}>
            <BrandLabel brand={brand} />
            <span className="track" aria-hidden="true"><span className="fill"
              style={{ background: brandColor(brand), width: `${Math.max(0, brand.reach / max) * 100}%` }} /></span>
            <span className="numeric count" title={brand.reach.toLocaleString()}>{compactNumber.format(brand.reach)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function GroupedEngagement({ brands, metrics }: { brands: ComparedBrand[]; metrics: Metrics }) {
  const fields = reportedMetrics(metrics);
  if (!fields.length) return <ReachChart brands={brands} />;
  return (
    <section className="card">
      <h3>Engagement by brand</h3>
      <p className="muted">Bars share a scale within each metric</p>
      {fields.map(({ key, label }) => {
        const max = Math.max(1, ...brands.map(({ id }) => metrics.get(id)?.[key] ?? 0));
        return (
          <div className="metric-group" key={key}>
            <h4>{label}</h4>
            <ul className="ranked">
              {brands.map((brand) => {
                const value = metrics.get(brand.id)?.[key];
                return (
                  <li key={brand.id}><BrandLabel brand={brand} />
                    <span className="track" aria-hidden="true">{value !== undefined && (
                      <span className="fill" style={{ background: brandColor(brand), width: `${Math.max(0, value / max) * 100}%` }} />
                    )}</span>
                    <span className="numeric count" title={value?.toLocaleString()}>{value === undefined ? "—" : compactNumber.format(value)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

export function SentimentCompare({ brands }: { brands: ComparedBrand[] }) {
  return (
    <section className="card">
      <h3>Sentiment by brand</h3>
      <p className="muted sentiment-key"><span><i className="swatch positive" />Positive</span>
        <span><i className="swatch neutral" />Neutral</span><span><i className="swatch negative" />Negative</span></p>
      <ul className="splatforms">
        {brands.map((brand) => (
          <li key={brand.id}>
            <BrandLabel brand={brand} />
            {sumCounts(brand.sentiment) ? <SentimentBar counts={brand.sentiment} /> : <span className="muted">No classified items</span>}
            <span className="numeric count" title="Posts and comments classified">{brand.labelled.toLocaleString()}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const SORTS = [
  { key: "posts", label: "Mentions" }, { key: "reach", label: "Views + interactions" },
  { key: "positiveShare", label: "Positive" }, { key: "negativeShare", label: "Negative" },
] as const;

type Metric = (typeof SORTS)[number]["key"];

export function ComparisonTable({ brands, themes, metrics }: Pick<Competitors, "brands" | "themes"> & { metrics: Metrics }) {
  const [sort, setSort] = useState<{ metric: Metric; descending: boolean }>({ metric: "posts", descending: true });
  const total = postTotal(brands);
  const fields = reportedMetrics(metrics);
  const rows = [...brands].sort((a, b) => {
    const left = a[sort.metric];
    const right = b[sort.metric];
    if (left === null || right === null) return Number(left === null) - Number(right === null);
    return sort.descending ? right - left : left - right;
  });
  return (
    <section className="card">
      <h3>Competitor comparison</h3>
      <p className="muted">Social mentions and engagement within the collected sample</p>
      <div className="scroll" role="region" aria-label="Competitor comparison totals" tabIndex={0}>
        <table className="comparison-table">
          <thead>
            <tr><th scope="col">Brand</th>{SORTS.map(({ key, label }) => (
              <th scope="col" key={key} aria-sort={key === sort.metric ? sort.descending ? "descending" : "ascending" : undefined}>
                <button type="button" onClick={() => setSort({ metric: key, descending: sort.metric !== key || !sort.descending })}>
                  {label}<span aria-hidden="true">{key === sort.metric ? sort.descending ? " ↓" : " ↑" : ""}</span>
                </button>
              </th>
            ))}{fields.map(({ key, label }) => <th scope="col" key={key}>{label}</th>)}
              <th scope="col">Mention share</th><th scope="col">Top complaint</th></tr>
          </thead>
          <tbody>
            {rows.map((brand) => {
              const leading = Object.entries(brand.complaints).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1])[0];
              return (
                <tr key={brand.id}><th scope="row"><BrandLabel brand={brand} /></th>
                  <td>{compactNumber.format(brand.posts)}</td><td>{compactNumber.format(brand.reach)}</td>
                  <td>{brand.positiveShare === null ? "—" : `${brand.positiveShare}%`}</td>
                  <td>{brand.negativeShare === null ? "—" : `${brand.negativeShare}%`}</td>
                  {fields.map(({ key }) => {
                    const value = metrics.get(brand.id)?.[key];
                    return <td key={key} title={value?.toLocaleString()}>{value === undefined ? "—" : compactNumber.format(value)}</td>;
                  })}
                  <td>{total ? formatShare.format(brand.posts / total) : "—"}</td>
                  <td>{leading ? `${themes.find((theme) => theme.id === leading[0])?.label ?? leading[0]} · ${leading[1]}` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
