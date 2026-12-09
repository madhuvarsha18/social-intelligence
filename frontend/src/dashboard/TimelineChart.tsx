import type { Timeline } from "../api";

const monthLabel = (month: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en", { ...options, timeZone: "UTC" });

function TimelineTable({ months }: { months: Timeline["months"] }) {
  return (
    <details>
      <summary>View as table</summary>
      <table>
        <thead>
          <tr><th>Month</th><th>Reddit</th><th>YouTube</th><th>Instagram</th><th>X</th></tr>
        </thead>
        <tbody>
          {months.map((entry) => (
            <tr key={entry.month}>
              <td>{monthLabel(entry.month, { month: "short", year: "numeric" })}</td>
              <td>{entry.reddit}</td>
              <td>{entry.youtube}</td>
              <td>{entry.instagram}</td>
              <td>{entry.twitter}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

export function TimelineChart({ timeline }: { timeline: Timeline }) {
  const { months, olderCount, undatedCount } = timeline;
  const max = Math.max(1, ...months.map((entry) => entry.reddit + entry.youtube + entry.instagram + entry.twitter));
  return (
    <section className="card">
      <h3>Mentions by month posted</h3>
      <p className="legend">
        <span><i className="swatch reddit" />Reddit</span>
        <span><i className="swatch youtube" />YouTube</span>
        <span><i className="swatch instagram" />Instagram</span>
        <span><i className="swatch twitter" />X</span>
        <span className="muted">Tallest bar: {max}</span>
      </p>
      <div className="columns">
        {months.map((entry) => {
          const name = monthLabel(entry.month, { month: "short", year: "numeric" });
          const tip = `${name}: ${entry.reddit} Reddit, ${entry.youtube} YouTube, ${entry.instagram} Instagram, ${entry.twitter} X`;
          return (
            <div className="column" key={entry.month} tabIndex={0} aria-label={tip} data-tip={tip}>
              <div className="stack">
                {entry.twitter > 0 && <div className="bar twitter" style={{ height: `${(entry.twitter / max) * 100}%` }} />}
                {entry.instagram > 0 && <div className="bar instagram" style={{ height: `${(entry.instagram / max) * 100}%` }} />}
                {entry.youtube > 0 && <div className="bar youtube" style={{ height: `${(entry.youtube / max) * 100}%` }} />}
                {entry.reddit > 0 && <div className="bar reddit" style={{ height: `${(entry.reddit / max) * 100}%` }} />}
              </div>
              <span className="muted">{monthLabel(entry.month, { month: "short" })}</span>
            </div>
          );
        })}
      </div>
      {olderCount > 0 && <p className="muted">{olderCount} older mentions are not shown.</p>}
      {undatedCount > 0 && <p className="muted">{undatedCount} mentions have no date from the source.</p>}
      <TimelineTable months={months} />
    </section>
  );
}
