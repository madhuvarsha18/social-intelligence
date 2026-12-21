import type { Competitors, GapRow } from "../api";
import { isWebLink } from "../format";
import { platformLabel } from "../platform";

const percent = (value: number | null) => value === null ? "—" : `${value}%`;
const deltaText = (delta: number | null) => delta === null ? "—" : `${delta > 0 ? "+" : ""}${delta} pts`;

function Evidence({ evidence }: { evidence?: GapRow["evidence"] }) {
  const links = evidence?.filter(({ url }) => isWebLink(url)) ?? [];
  return links.length ? (
    <details className="gap-evidence">
      <summary>Source examples</summary>
      <ul>
        {links.map(({ url, platform }, index) => (
          <li key={`${url}-${index}`}><a href={url} target="_blank" rel="noreferrer">{platformLabel(platform)} source {index + 1} ↗</a></li>
        ))}
      </ul>
    </details>
  ) : <span className="muted">—</span>;
}

export function GapAnalysis({ gaps, platforms }: { gaps: Competitors["gaps"]; platforms: string[] }) {
  const sentiment = gaps.sentiment.map((row) => ({ ...row, name: row.metric }));
  const complaint = gaps.complaints.filter((row) => row.verdict !== "level").map((row) => ({ ...row, name: `Complaints · ${row.label}` }));
  return (
    <section className="card">
      <h2>Evidence from the comparison sample</h2>
      <p className="muted">Peer figures average organisations meeting the sample requirements. Shared sources · {platforms.map(platformLabel).join(", ")}.</p>
      {gaps.highlights.length > 0 && <ul className="highlights">{gaps.highlights.map((line) => <li key={line}>{line}</li>)}</ul>}
      <div className="scroll" tabIndex={0} role="region" aria-label="Comparison gaps">
        <table className="gaps">
          <thead>
            <tr><th scope="col">Metric</th><th scope="col">Primary</th><th scope="col">Peers</th><th scope="col">Difference</th>
              <th scope="col">Sample size</th><th scope="col">Evidence</th></tr>
          </thead>
          <tbody>
            {[...sentiment, ...complaint].map((row) => (
              <tr key={row.name}>
                <th scope="row">{row.name}</th>
                <td>{percent(row.you)}</td>
                <td>{percent(row.peers)}</td>
                <td>{deltaText(row.delta)}</td>
                <td>{row.sample ? `${row.sample.you} primary · ${row.sample.peers} across ${row.sample.peerCount} peers` : "—"}</td>
                <td><Evidence evidence={row.evidence} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
