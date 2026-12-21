import type { Ranked } from "../api";
import { compactNumber } from "../format";
import { platformStyle } from "../platform";

interface Props {
  title: string;
  note: string;
  items?: Ranked[];
  prefix?: string;
  emptyText?: string;
}

export function RankedBars({ title, note, items, prefix = "", emptyText = "Insufficient mentions to rank." }: Props) {
  const max = Math.max(1, ...(items ?? []).map((item) => item.count));
  return (
    <section className="card">
      <h2>{title}</h2>
      <p className="muted">{note}</p>
      {items?.length ? (
        <ul className="ranked" style={prefix === "r/" ? platformStyle("reddit") : undefined}>
          {items.map((item) => (
            <li key={item.label}>
              <span className="ranked-label">{prefix}{item.label}</span>
              <span className="track" aria-hidden="true"><span className="fill" style={{ width: `${(item.count / max) * 100}%` }} /></span>
              <span className="numeric count" title={item.count.toLocaleString()}>{compactNumber.format(item.count)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="panel-empty">{emptyText}</p>
      )}
    </section>
  );
}
