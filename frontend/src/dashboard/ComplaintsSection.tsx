import type { Complaints, ComplaintTheme } from "../api";
import { platformLabel } from "../platform";

function ThemeRow({ theme, max }: { theme: ComplaintTheme; max: number }) {
  return (
    <li>
      <details className="theme">
        <summary>
          <span className="label">{theme.label}</span>
          <span className="track"><span className="fill" style={{ width: `${(theme.count / max) * 100}%` }} /></span>
          <span className="count">{theme.count} · {theme.share}%</span>
        </summary>
        <ul className="voices">
          {theme.examples.map((example, index) => (
            <li key={index}>
              <p>“{example.text}”</p>
              <p className="muted">
                {platformLabel(example.platform)} {example.kind} · {example.likes.toLocaleString()} likes ·{" "}
                {Date.parse(example.postedAt) === 0 ? "date unknown" : new Date(example.postedAt).toLocaleDateString()} ·{" "}
                <a href={example.url} target="_blank" rel="noreferrer">source</a>
              </p>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

export function ComplaintsSection({ complaints }: { complaints: Complaints }) {
  const max = Math.max(1, ...complaints.categories.map((theme) => theme.count));
  return (
    <section className="card">
      <h3>Complaints by theme</h3>
      {complaints.total === 0 ? (
        <p className="muted">No complaints found yet. Press Analyse to collect and sort them.</p>
      ) : (
        <>
          <p className="muted">
            {complaints.total} negative posts and comments sorted by AI. Open a theme to read what people said.
          </p>
          <ul className="themes">
            {complaints.categories.map((theme) => (
              <ThemeRow key={theme.id} theme={theme} max={max} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
