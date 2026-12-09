import type { CSSProperties } from "react";
import { compactNumber } from "../format";

export function Donut({ segments, total, label }: {
  segments: { id: string; value?: number; color: string }[];
  total?: number;
  label: string;
}) {
  let offset = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 144 144" fill="none" aria-hidden="true">
        <circle className="donut-track" cx="72" cy="72" r="62" strokeWidth="15" />
        {total !== undefined && total > 0 && segments.map(({ id, value, color }) => {
          if (value === undefined || value <= 0) return null;
          const share = (value / total) * 100;
          const start = offset;
          offset += share;
          return (
            <circle className="donut-segment" key={id} style={{ "--source-color": color } as CSSProperties}
              cx="72" cy="72" r="62" strokeWidth="15" pathLength="100"
              strokeDasharray={`${share} ${100 - share}`} strokeDashoffset={-start} />
          );
        })}
      </svg>
      <dl className="donut-total">
        <dt>{label}</dt>
        <dd className="numeric" title={total?.toLocaleString()}>{total === undefined ? "—" : compactNumber.format(total)}</dd>
      </dl>
    </div>
  );
}
