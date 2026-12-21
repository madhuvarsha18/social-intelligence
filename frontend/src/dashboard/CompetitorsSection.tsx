import type { Analysis, Competitors } from "../api";
import { publicationDate } from "../format";
import { platformLabel } from "../platform";
import type { MonthlySeries } from "../analysisData";
import { ComplaintHeatmap } from "./ComplaintHeatmap";
import { brandSeries, ComparisonTable, GroupedEngagement, SentimentCompare, ShareOfVoice } from "./CompareCharts";
import { CompetitorManager } from "./CompetitorManager";
import { GapAnalysis } from "./GapAnalysis";
import { TimelineChart } from "./TimelineChart";

interface Props {
  analysis: Analysis;
  isBusy: boolean;
  onAdd: (name: string, location: string) => void;
  onRemove: (competitorId: string) => void;
  onCollect: (competitorId: string) => void;
  onRefresh: () => void;
}

function comparisonTimeline(brands: Competitors["brands"]): MonthlySeries {
  const map = new Map<string, Map<string, number>>();
  const sources = brands.map((brand) => ({ id: brand.id, counts: new Map(brand.timeline.map(({ month, count }) => [month, count])) }));
  const months = [...new Set(brands.flatMap((brand) => brand.timeline.map(({ month }) => month)))].sort();
  for (const month of months) map.set(month, new Map(sources.map(({ id, counts }) => [id, counts.get(month) ?? 0])));
  return { months: [...map].map(([month, counts]) => ({ month, counts })),
    platforms: sources.map(({ id }) => id), olderCount: 0, undatedCount: 0 };
}

export function CompetitorsSection({ analysis, ...controls }: Props) {
  const { competitors } = analysis.insights;
  const { methodology, brands, gaps, themes } = competitors;
  const comparable = brands.filter(({ posts }) => posts !== null);
  const series = new Map(comparable.map((brand) => [brand.id, brandSeries(brand)]));
  return (
    <div className="stack-cards">
      <CompetitorManager brand={analysis.brand.name} comparison={competitors} {...controls} />
      {methodology.basis === "unavailable" ? (
        <section className="card"><h2>Comparison unavailable</h2>
          <p className="panel-empty">Collect recent samples for the primary organisation and a verified competitor with a shared source.</p>
        </section>
      ) : (
        <>
          <div className="notice">
            <strong>{publicationDate(methodology.startAt)} – {publicationDate(methodology.endAt)}</strong>
            <span>Shared sources · {methodology.platforms.map(platformLabel).join(", ")}. Each platform contributes its latest bounded sample.</span>
          </div>
          <ComparisonTable brands={comparable} />
          <TimelineChart title="Sampled public mentions by organisation" timeline={comparisonTimeline(comparable)}
            getSeries={(id) => series.get(id) ?? { name: id, color: "var(--source-other)" }} />
          <div className="pair">
            <ShareOfVoice brands={comparable} />
            <GroupedEngagement brands={comparable} />
          </div>
          <SentimentCompare brands={comparable} />
          <ComplaintHeatmap brands={comparable} themes={themes} minComplaints={methodology.rules.minComplaints} minCoverage={methodology.rules.minCoverage} />
          {competitors.hasEnoughData
            ? <GapAnalysis gaps={gaps} platforms={methodology.platforms} />
            : <section className="card"><h2>Gap analysis</h2><p className="panel-empty">Insufficient comparable feedback for a gap finding.</p></section>}
        </>
      )}
    </div>
  );
}
