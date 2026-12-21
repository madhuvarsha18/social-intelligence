import type { Complaints, ComplaintTheme } from "../api";
import { feedbackExcerpt, isWebLink, publicationDate } from "../format";
import { PlatformLabel } from "../PlatformLabel";

function ThemeRow({ theme, max }: { theme: ComplaintTheme; max: number }) {
  return (
    <li>
      <details className="theme">
        <summary>
          <span className="label">{theme.label}</span>
          <span className="track" aria-hidden="true"><span className="fill" style={{ width: `${(theme.count / max) * 100}%` }} /></span>
          <span className="count">{theme.count.toLocaleString()} <span className="sr-only">mentions,</span> <span className="theme-share">{theme.share}%</span></span>
        </summary>
        {theme.examples.length === 0 && <p className="panel-empty">No supporting examples available.</p>}
        <ul className="voices">
          {theme.examples.map((example, index) => (
            <li key={`${example.url}-${index}`}>
              <blockquote>{feedbackExcerpt(example.text)}</blockquote>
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

export function ComplaintsSection({ complaints, incomplete }: { complaints: Complaints; incomplete: boolean }) {
  const max = Math.max(1, ...complaints.categories.map((theme) => theme.count));
  return (
    <section className="card">
      <h2>Reported concerns by theme</h2>
      <p className="muted">Themes identified in collected public posts and comments.</p>
      {complaints.categories.length === 0 ? (
        <p className="panel-empty">{incomplete ? "Complaint coverage is incomplete." : "No categorised complaints available."}</p>
      ) : (
        <>
          <p className="theme-description muted">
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
