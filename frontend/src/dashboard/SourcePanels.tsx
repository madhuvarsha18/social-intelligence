import { ENGAGEMENT, type SourceStats } from "../analysisData";
import { compactNumber, formatShare } from "../format";
import { platformInfo } from "../platform";
import { PlatformLabel } from "../PlatformLabel";
import { Donut } from "./Donut";

export function SourceDistribution({ sources = [], mentions }: { sources?: SourceStats[]; mentions?: number }) {
  return (
    <section className="card distribution" id="data-sources" tabIndex={-1} aria-labelledby="source-heading">
      <h3 id="source-heading">Source distribution</h3>
      <p className="muted">Share of collected mentions</p>
      <Donut label="Mentions" total={mentions}
        segments={sources.map(({ platform, posts }) => ({ id: platform, value: posts, color: platformInfo(platform).color }))} />
      {sources.length > 0 ? (
        <table className="source-distribution" aria-label="Mentions by data source">
          <thead>
            <tr><th scope="col">Source</th><th scope="col">Mentions</th><th scope="col">Share</th></tr>
          </thead>
          <tbody>
            {sources.map(({ platform, posts }) => (
              <tr key={platform}>
                <th scope="row"><PlatformLabel platform={platform} /></th>
                <td title={posts?.toLocaleString()}>{posts === undefined ? "—" : compactNumber.format(posts)}</td>
                <td>{posts !== undefined && mentions ? formatShare.format(posts / mentions) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="muted distribution-empty">Source counts appear after analysis.</p>}
    </section>
  );
}

export function PlatformEngagement({ sources = [] }: { sources?: SourceStats[] }) {
  const metrics = ENGAGEMENT.filter(({ key }) => sources.some(({ engagement }) => engagement[key] !== undefined));

  return (
    <section className="card">
      <h3>Platform engagement</h3>
      <p className="muted">Totals reported by each data source</p>
      {metrics.length > 0 ? (
        <table aria-label="Engagement by data source">
          <thead>
            <tr><th scope="col">Source</th>{metrics.map(({ key, label }) => <th scope="col" key={key}>{label}</th>)}</tr>
          </thead>
          <tbody>
            {sources.map(({ platform, engagement }) => (
              <tr key={platform}>
                <th scope="row"><PlatformLabel platform={platform} /></th>
                {metrics.map(({ key }) => {
                  const value = engagement[key];
                  return <td key={key} title={value?.toLocaleString()}>{value === undefined ? "—" : compactNumber.format(value)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="panel-empty">No engagement metrics available.</p>}
    </section>
  );
}
