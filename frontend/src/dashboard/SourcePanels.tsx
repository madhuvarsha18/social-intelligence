import { ENGAGEMENT, type SourceStats } from "../analysisData";
import { compactNumber, formatShare } from "../format";
import { platformInfo } from "../platform";
import { PlatformLabel } from "../PlatformLabel";
import { Donut } from "./Donut";

export function SourceDistribution({ sources = [], mentions }: { sources?: SourceStats[]; mentions?: number }) {
  return (
    <section className="card distribution" id="data-sources" tabIndex={-1} aria-labelledby="source-heading">
      <h2 id="source-heading">Platform coverage</h2>
      <p className="muted">Share of collected mentions</p>
      <div className="source-breakdown">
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
      ) : <p className="muted">Platform counts appear after analysis.</p>}
      </div>
    </section>
  );
}

export function PlatformEngagement({ sources = [] }: { sources?: SourceStats[] }) {
  const metrics = ENGAGEMENT.filter(({ key }) => sources.some(({ engagement }) => engagement[key] !== undefined));

  return (
    <section className="card">
      <h2>Platform engagement</h2>
      <p className="muted">Totals reported by each data source</p>
      {metrics.length > 0 ? (
        <div className="scroll" tabIndex={0} role="region" aria-label="Platform engagement table"><table aria-label="Engagement by data source">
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
        </table></div>
      ) : <p className="panel-empty">No engagement metrics available.</p>}
    </section>
  );
}
