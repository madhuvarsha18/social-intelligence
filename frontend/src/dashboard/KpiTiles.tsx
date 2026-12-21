import { ENGAGEMENT, sumAvailable, type SourceStats } from "../analysisData";
import { compactNumber } from "../format";
import { Icon } from "../Icon";
import { platformInfo } from "../platform";

interface Props {
  sources?: SourceStats[];
  mentions?: number;
  isLoading: boolean;
}

export function KpiTiles({ sources = [], mentions, isLoading }: Props) {
  const hasGeneralViews = sources.some(({ platform, engagement }) =>
    engagement.views !== undefined && platformInfo(platform).views !== "video",
  );
  const metrics = [
    { key: "posts", label: "Public mentions", icon: "activity", total: mentions },
    ...ENGAGEMENT.map(({ key, label, icon }) => ({
      key,
      label: key === "views" && !hasGeneralViews ? "Total video views" : `Total ${label.toLowerCase()}`,
      icon,
      total: sumAvailable(sources.map(({ engagement }) => engagement[key])),
    })),
  ] as const;
  return (
    <dl className="kpis" aria-label="Collected totals">
      {metrics.map(({ key, label, icon, total }) => (
        <div className="kpi" data-metric={key} key={key}>
          <dt>{label}<span className="kpi-icon"><Icon name={icon} /></span></dt>
          <dd className="headline numeric" title={total?.toLocaleString()}>
            {total === undefined
              ? isLoading ? <span className="skeleton" aria-hidden="true" /> : <span className="muted">—</span>
              : compactNumber.format(total)}
          </dd>
          {total === undefined && !isLoading && <dd className="kpi-note">Unavailable</dd>}
        </div>
      ))}
    </dl>
  );
}
