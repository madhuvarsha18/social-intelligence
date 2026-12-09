import { useId, type CSSProperties } from "react";
import type { MonthlySeries } from "../analysisData";
import { compactNumber } from "../format";
import { Icon } from "../Icon";
import { platformInfo } from "../platform";

const monthLabel = (month: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en", { ...options, timeZone: "UTC" });

const fullMonth = { month: "short", year: "numeric" } as const;
const DASH_PATTERNS = [undefined, "5 3", "2 3", "9 3", "6 3 2 3"];
type SeriesInfo = (id: string) => { name: string; color: string };
const seriesStyle = (color: string) => ({ "--source-color": color }) as CSSProperties;

function TimelineTable({ months, platforms, getSeries }: MonthlySeries & { getSeries: SeriesInfo }) {
  return (
    <details>
      <summary>View as table</summary>
      <div className="timeline-table" tabIndex={0} role="region" aria-label="Monthly counts by series">
        <table aria-label="Monthly mention counts">
          <thead>
            <tr><th scope="col">Month</th>{platforms.map((platform) => <th scope="col" key={platform}>{getSeries(platform).name}</th>)}</tr>
          </thead>
          <tbody>
            {months.map(({ month, counts }) => (
              <tr key={month}>
                <th scope="row">{monthLabel(month, fullMonth)}</th>
                {platforms.map((platform) => <td key={platform}>{counts.get(platform)?.toLocaleString() ?? "—"}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

const PLOT_WIDTH = 1000;
const PLOT_HEIGHT = 180;

function plotSegments(months: MonthlySeries["months"], platform: string, max: number) {
  const segments: { x: number; y: number }[][] = [];
  let current: (typeof segments)[number] | undefined;
  for (const [index, { counts }] of months.entries()) {
    const count = counts.get(platform);
    if (count === undefined) {
      current = undefined;
      continue;
    }
    if (!current) {
      current = [];
      segments.push(current);
    }
    current.push({
      x: ((index + 0.5) / months.length) * PLOT_WIDTH,
      y: PLOT_HEIGHT * (1 - count / max),
    });
  }
  return segments;
}

function TimelineLines({ months, platforms, max, getSeries }: Pick<MonthlySeries, "months" | "platforms"> & {
  max: number;
  getSeries: SeriesInfo;
}) {
  const gradientId = useId();
  const showFill = platforms.length <= 2;

  return (
    <svg className="plot-lines" viewBox={`0 0 ${PLOT_WIDTH} ${PLOT_HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
      {showFill && (
        <defs>
          {platforms.map((platform, index) => (
            <linearGradient id={`${gradientId}-${index}`} key={platform} style={seriesStyle(getSeries(platform).color)} x2="0" y2="1">
              <stop offset="0%" stopColor="var(--source-color)" stopOpacity=".2" />
              <stop offset="100%" stopColor="var(--source-color)" stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
      )}
      {platforms.map((platform, index) => (
        <g key={platform} style={seriesStyle(getSeries(platform).color)}>
          {plotSegments(months, platform, max).map((segment) => {
            const first = segment[0];
            const last = segment[segment.length - 1];
            if (segment.length === 1) {
              return (
                <line key={first.x} className="series-line" x1={first.x} x2={first.x} y1={first.y} y2={first.y}
                  strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              );
            }
            const points = segment.map(({ x, y }) => `${x},${y}`).join(" ");
            return (
              <g key={first.x}>
                {showFill && (
                  <polygon points={`${first.x},${PLOT_HEIGHT} ${points} ${last.x},${PLOT_HEIGHT}`} fill={`url(#${gradientId}-${index})`} />
                )}
                <polyline className="series-line" points={points} strokeDasharray={DASH_PATTERNS[index % DASH_PATTERNS.length]}
                  vectorEffect="non-scaling-stroke" />
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
}

export function TimelineChart({ timeline, title = "Monthly mention volume", getSeries = platformInfo }: {
  timeline?: MonthlySeries;
  title?: string;
  getSeries?: SeriesInfo;
}) {
  const headingId = useId();
  const months = timeline?.months ?? [];
  const platforms = timeline?.platforms ?? [];
  const peak = Math.max(0, ...months.flatMap(({ counts }) => [...counts.values()]));
  const step = Math.max(1, Math.ceil(peak / 4));
  const max = step * 4;
  const ticks = [max, 3 * step, 2 * step, step, 0];
  const firstMonth = months[0];
  const lastMonth = months.at(-1);
  const period = firstMonth && lastMonth
    ? `${monthLabel(firstMonth.month, fullMonth)} – ${monthLabel(lastMonth.month, fullMonth)}`
    : "By publication month";
  const olderCount = timeline?.olderCount ?? 0;
  const undatedCount = timeline?.undatedCount ?? 0;

  return (
    <section className="card timeline" aria-labelledby={headingId}>
      <div className="card-head">
        <div>
          <h3 id={headingId}>{title}</h3>
          <p className="muted">{period}</p>
        </div>
        {platforms.length > 0 && (
          <ul className="legend" aria-label="Chart legend">
            {platforms.map((platform, index) => (
              <li className="legend-source" style={seriesStyle(getSeries(platform).color)} key={platform}>
                <svg viewBox="0 0 17 4" width="17" height="4" aria-hidden="true">
                  <path className="series-line" d="M0 2h17" strokeDasharray={DASH_PATTERNS[index % DASH_PATTERNS.length]} />
                </svg>
                {getSeries(platform).name}
              </li>
            ))}
          </ul>
        )}
      </div>
      {peak > 0 ? (
        <div className="plot">
          <div className="axis numeric" aria-hidden="true">
            {ticks.map((tick) => <span key={tick}>{compactNumber.format(tick)}</span>)}
          </div>
          <div className="columns">
            <div className="gridlines" aria-hidden="true">
              {ticks.map((tick) => <span key={tick} />)}
            </div>
            <TimelineLines months={months} platforms={platforms} max={max} getSeries={getSeries} />
            {months.map(({ month, counts }) => {
              const name = monthLabel(month, fullMonth);
              const descriptions = platforms.map((platform) => ({
                platform,
                label: getSeries(platform).name,
                count: counts.get(platform),
              }));
              const accessibleCounts = descriptions.map(({ label, count }) => `${label} ${count?.toLocaleString() ?? "unavailable"}`);
              return (
                <div className="column" key={month} tabIndex={0} role="img" aria-label={`${name}, ${accessibleCounts.join(", ")}`}>
                  <div className="month-track" aria-hidden="true">
                    {[...counts].map(([platform, count]) => (
                      <span className="plot-point" key={platform}
                        style={{ ...seriesStyle(getSeries(platform).color), bottom: `${(count / max) * 100}%` }} />
                    ))}
                  </div>
                  <span className="month" aria-hidden="true">{monthLabel(month, { month: "short" })}</span>
                  <span className="chart-tip" aria-hidden="true">
                    <strong>{name}</strong>
                    {descriptions.map(({ platform, label, count }) => (
                      <span key={platform}>{label} <b className="numeric">{count?.toLocaleString() ?? "—"}</b></span>
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="plot-empty">
          <span className="empty-icon"><Icon name="activity" /></span>
          <p>{timeline ? "No dated mentions in this period" : "No entity analysed yet"}</p>
          {!timeline && <span className="muted">Run an analysis to see when mentions were published.</span>}
        </div>
      )}
      {(peak > 0 || olderCount > 0 || undatedCount > 0) && (
        <div className="timeline-footer">
          {(olderCount > 0 || undatedCount > 0) && (
            <p className="timeline-notes muted">
              {olderCount > 0 && <span>Earlier <b className="numeric">{olderCount.toLocaleString()}</b></span>}
              {undatedCount > 0 && <span>Undated <b className="numeric">{undatedCount.toLocaleString()}</b></span>}
            </p>
          )}
          {peak > 0 && timeline && <TimelineTable {...timeline} getSeries={getSeries} />}
        </div>
      )}
    </section>
  );
}
