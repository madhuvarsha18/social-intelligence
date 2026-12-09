import type { PlatformSummary } from "../api";

const METRICS = [
  { key: "posts", label: "Mentions" },
  { key: "comments", label: "Comments" },
  { key: "likes", label: "Likes" },
  { key: "views", label: "Video views" },
] as const;

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export function KpiTiles({ platforms }: { platforms: PlatformSummary[] }) {
  return (
    <div className="kpis">
      {METRICS.map(({ key, label }) => {
        const total = platforms.reduce((sum, platform) => sum + platform[key], 0);
        return (
          <section className="card" key={key}>
            <p className="muted">{label}</p>
            <p className="headline" title={total.toLocaleString()}>{compact.format(total)}</p>
          </section>
        );
      })}
    </div>
  );
}
