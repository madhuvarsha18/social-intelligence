import type { Complaints, ComplaintTheme } from "../api";
import { isWebLink, publicationDate } from "../format";
import { PlatformLabel } from "../PlatformLabel";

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
            <li key={`${example.url}-${index}`}>
              <blockquote>{example.text}</blockquote>
              <div className="voice-meta muted">
                <PlatformLabel platform={example.platform} badge />
                <span>{example.kind}</span><span>{publicationDate(example.postedAt)}</span>
                {isWebLink(example.url) && <a href={example.url} target="_blank" rel="noreferrer">Original source ↗</a>}
              </div>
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
        <p className="panel-empty">No categorised complaints available.</p>
      ) : (
        <>
          <p className="muted">
            {complaints.total.toLocaleString()} categorised posts and comments. Open a theme to read representative feedback.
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
