import type { Ranked } from "../api";

interface Props {
  title: string;
  note: string;
  items: Ranked[];
  prefix?: string;
}

export function RankedBars({ title, note, items, prefix = "" }: Props) {
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <section className="card">
      <h3>{title}</h3>
      <p className="muted">{note}</p>
      {items.length === 0 && <p className="muted">Not enough data yet.</p>}
      <ul className="ranked">
        {items.map((item) => (
          <li key={item.label} title={`${prefix}${item.label}: ${item.count} mentions`}>
            <span className="label">{prefix}{item.label}</span>
            <span className="track"><span className="fill" style={{ width: `${(item.count / max) * 100}%` }} /></span>
            <span className="count">{item.count}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
