import { useState } from "react";
import { ENGAGEMENT } from "../analysisData";
import type { ComparedBrand } from "../api";
import { compactNumber, formatShare } from "../format";
import { PlatformLabel } from "../PlatformLabel";
import { Donut } from "./Donut";
import { SentimentBar, SentimentKey, sumCounts } from "./SentimentBar";

function brandColor(brand: ComparedBrand) {
  if (brand.isClient) return "var(--brand-blue)";
  const seed = [...brand.id].reduce((hash, part) => (hash * 31 + part.charCodeAt(0)) % 360, 0);
  const hue = (seed * 137) % 285;
  return `hsl(${hue < 195 ? hue : hue + 75} var(--peer-saturation) var(--peer-lightness))`;
}

export const brandSeries = (brand: ComparedBrand) => ({
  name: brand.isClient ? `${brand.name} (primary)` : brand.name, color: brandColor(brand),
});

export function BrandLabel({ brand }: { brand: ComparedBrand }) {
  return <span className="brand-label"><i className="swatch" style={{ background: brandColor(brand) }} aria-hidden="true" />
    {brand.name}{brand.isClient && <small className="primary-label">Primary</small>}</span>;
}

const postTotal = (brands: ComparedBrand[]) => brands.reduce((sum, brand) => sum + (brand.posts ?? 0), 0);
const valueOrDash = (value: number | null | undefined) => value == null ? "—" : compactNumber.format(value);
const percentOrDash = (value: number | null) => value == null ? "—" : `${value}%`;

export function ShareOfVoice({ brands }: { brands: ComparedBrand[] }) {
  const total = postTotal(brands);
  return (
    <section className="card">
      <h2>Share of monitored mentions</h2>
      <p className="muted">Relevant posts in the shared-source sample</p>
      <div className="sentiment-summary">
        <Donut label="Mentions" total={total} segments={brands.map((brand) => ({
          id: brand.id, value: brand.posts ?? undefined, color: brandColor(brand),
        }))} />
        <dl className="sentiment-legend">
          {brands.map((brand) => <div key={brand.id}><dt><BrandLabel brand={brand} /></dt>
            <dd className="numeric">{total && brand.posts !== null ? formatShare.format(brand.posts / total) : "—"}</dd></div>)}
        </dl>
      </div>
    </section>
  );
}

export function GroupedEngagement({ brands }: { brands: ComparedBrand[] }) {
  const fields = ENGAGEMENT.filter(({ key }) => brands.some((brand) => brand.engagement[key] !== undefined));
  return (
    <section className="card">
      <h2>Reported engagement</h2>
      <p className="muted">Each metric uses its own scale. Views are platform-reported counts.</p>
      {!fields.length && <p className="panel-empty">No engagement values were reported.</p>}
      {fields.map(({ key, label }) => {
        const max = Math.max(1, ...brands.map((brand) => brand.engagement[key] ?? 0));
        return (
          <div className="metric-group" key={key}>
            <h3>{label}</h3>
            <ul className="ranked">
              {brands.map((brand) => {
                const value = brand.engagement[key];
                return (
                  <li key={brand.id}><BrandLabel brand={brand} />
                    <span className="track" aria-hidden="true">{value !== undefined && (
                      <span className="fill" style={{ background: brandColor(brand), width: `${(value / max) * 100}%` }} />
                    )}</span>
                    <span className="numeric count" title={value?.toLocaleString()}>{valueOrDash(value)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      <details className="peer-platform-totals">
        <summary>View mentions and engagement by platform</summary>
        <div className="scroll" tabIndex={0} role="region" aria-label="Comparison totals by platform">
          <table>
            <thead><tr><th scope="col">Organisation and source</th><th scope="col">Mentions</th>
              {ENGAGEMENT.map(({ key, label }) => <th key={key} scope="col">{label}</th>)}
            </tr></thead>
            <tbody>{brands.flatMap((brand) => brand.platforms.map((row) => (
              <tr key={`${brand.id}-${row.platform}`}>
                <th scope="row"><span className="peer-source-label"><BrandLabel brand={brand} /><PlatformLabel platform={row.platform} /></span></th>
                <td>{valueOrDash(row.posts)}</td>
                {ENGAGEMENT.map(({ key }) => <td key={key}>{valueOrDash(row[key])}</td>)}
              </tr>
            )))}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

export function SentimentCompare({ brands }: { brands: ComparedBrand[] }) {
  return (
    <section className="card">
      <h2>Public sentiment by organisation and platform</h2>
      <SentimentKey />
      {brands.map((brand) => (
        <div className="peer-sentiment" key={brand.id}>
          <h3><BrandLabel brand={brand} /></h3>
          <p className="muted">{brand.labelled} of {brand.eligibleItems} relevant items classified
            {!brand.sentimentSufficient && " · Insufficient evidence for a gap finding"}</p>
          <ul className="splatforms">
            {brand.platforms.map(({ platform }) => {
              const counts = brand.sentimentByPlatform.find((entry) => entry.platform === platform);
              return (
                <li key={platform}><PlatformLabel platform={platform} />
                  {counts && sumCounts(counts) > 0 ? <SentimentBar counts={counts} /> : <span className="muted">No classified items</span>}
                  <span className="count numeric">{counts ? sumCounts(counts) : "—"}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}

const SORTS = [
  { key: "posts", label: "Mentions" }, { key: "positiveShare", label: "Positive" },
  { key: "neutralShare", label: "Neutral" }, { key: "negativeShare", label: "Negative" },
] as const;
type Metric = (typeof SORTS)[number]["key"];

export function ComparisonTable({ brands }: { brands: ComparedBrand[] }) {
  const [sort, setSort] = useState<{ metric: Metric; descending: boolean }>({ metric: "posts", descending: true });
  const total = postTotal(brands);
  const rows = [...brands].sort((a, b) => {
    const left = a[sort.metric];
    const right = b[sort.metric];
    if (left === null || right === null) return Number(left === null) - Number(right === null);
    return sort.descending ? right - left : left - right;
  });
  return (
    <section className="card">
      <h2>Competitor comparison</h2>
      <p className="muted">Descriptive figures for public posts and comments sampled on shared sources. An em dash indicates an unavailable value.</p>
      <div className="scroll" role="region" aria-label="Competitor comparison totals" tabIndex={0}>
        <table className="comparison-table">
          <thead>
            <tr><th scope="col">Organisation</th>{SORTS.map(({ key, label }) => (
              <th scope="col" key={key} aria-sort={key === sort.metric ? sort.descending ? "descending" : "ascending" : undefined}>
                <button type="button" onClick={() => setSort({ metric: key, descending: sort.metric !== key || !sort.descending })}>
                  {label}<span aria-hidden="true">{key === sort.metric ? sort.descending ? " ↓" : " ↑" : ""}</span>
                </button>
              </th>
            ))}
              <th scope="col">Classified</th><th scope="col">Coverage</th>
              {ENGAGEMENT.map(({ key, label }) => <th scope="col" key={key}>{label}</th>)}
              <th scope="col">Mention share</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((brand) => (
              <tr key={brand.id} data-primary={brand.isClient}>
                <th scope="row"><BrandLabel brand={brand} /></th>
                <td>{valueOrDash(brand.posts)}</td>
                <td>{percentOrDash(brand.positiveShare)}</td>
                <td>{percentOrDash(brand.neutralShare)}</td>
                <td>{percentOrDash(brand.negativeShare)}</td>
                <td>{brand.labelled.toLocaleString()} / {brand.eligibleItems.toLocaleString()}</td>
                <td>{brand.coverage === null ? "—" : formatShare.format(brand.coverage)}{!brand.sentimentSufficient && <small className="muted table-note">Insufficient</small>}</td>
                {ENGAGEMENT.map(({ key }) => <td key={key}>{valueOrDash(brand.engagement[key])}</td>)}
                <td>{total && brand.posts !== null ? formatShare.format(brand.posts / total) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
