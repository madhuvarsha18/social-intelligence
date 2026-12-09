import type { ComplaintGap, Competitors, GapRow, Verdict } from "../api";

const VERDICT_TEXT: Record<Verdict | ComplaintGap["verdict"], string> = {
  ahead: "▲ Ahead",
  behind: "▼ Behind",
  level: "● Level",
  unknown: "Not enough data",
  worse: "▼ Gap to fix",
  better: "▲ Strength",
};

const verdictClass = (verdict: string) => (verdict === "ahead" || verdict === "better" ? "good" : verdict === "behind" || verdict === "worse" ? "bad" : "flat");

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

function formatMetric(row: GapRow, value: number | null) {
  if (value === null) {
    return "–";
  }
  return row.unit === "x" ? compact.format(value) : `${value}%`;
}

function formatGap(row: GapRow) {
  if (row.delta === null) {
    return "–";
  }
  return row.unit === "x" ? `${row.delta}x` : `${row.delta > 0 ? "+" : ""}${row.delta} pts`;
}

export function GapAnalysis({ gaps }: { gaps: Competitors["gaps"] }) {
  const complaintGaps = gaps.complaints.filter((gap) => gap.verdict !== "level");
  return (
    <section className="card">
      <h3>Gap analysis</h3>
      <p className="muted">Benchmarks use the average of sampled competitors.</p>
      {gaps.highlights.length > 0 && (
        <ul className="highlights">
          {gaps.highlights.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      <div className="scroll" tabIndex={0} role="region" aria-label="Competitive gaps">
        <table className="gaps">
          <thead>
            <tr><th>Metric</th><th>You</th><th>Competitors</th><th>Gap</th><th>Verdict</th></tr>
          </thead>
          <tbody>
            {gaps.sentiment.map((row) => (
              <tr key={row.metric}>
                <th scope="row">{row.metric}</th>
                <td>{formatMetric(row, row.you)}</td>
                <td>{formatMetric(row, row.peers)}</td>
                <td>{formatGap(row)}</td>
                <td className={`verdict ${verdictClass(row.verdict)}`}>{VERDICT_TEXT[row.verdict]}</td>
              </tr>
            ))}
            {complaintGaps.map((gap) => (
              <tr key={gap.id}>
                <th scope="row">Complaints: {gap.label}</th>
                <td>{gap.you}%</td>
                <td>{gap.peers}%</td>
                <td>{gap.delta > 0 ? "+" : ""}{gap.delta} pts</td>
                <td className={`verdict ${verdictClass(gap.verdict)}`}>{VERDICT_TEXT[gap.verdict]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
