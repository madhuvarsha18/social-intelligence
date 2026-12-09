import { useEffect, useState } from "react";
import { dashboardData, ENGAGEMENT, sumAvailable, type MonthlySeries, type SourceStats } from "../analysisData";
import { fetchAnalysis, type Analysis } from "../api";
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
}

function compareSnapshots(records: Analysis[]) {
  const dates = new Map<string, Map<string, number>>();
  const metrics = new Map<string, SourceStats["engagement"]>();
  const timeline: MonthlySeries = { months: [], platforms: [], olderCount: 0, undatedCount: 0 };
  for (const record of records) {
    const { sources, mentions, timeline: savedTimeline } = dashboardData(record);
    const id = record.brand._id;
    const values: SourceStats["engagement"] = {};
    for (const { key } of ENGAGEMENT) values[key] = sumAvailable(sources.map(({ engagement }) => engagement[key]));
    metrics.set(id, values);
    timeline.platforms.push(id);
    timeline.olderCount += savedTimeline.olderCount;
    timeline.undatedCount += savedTimeline.undatedCount;
    for (const { month, counts } of savedTimeline.months) {
      const totals = dates.get(month) ?? new Map<string, number>();
      const total = sumAvailable([...counts.values()]) ?? (mentions === 0 ? 0 : undefined);
      if (total !== undefined) totals.set(id, total);
      dates.set(month, totals);
    }
  }
  timeline.months = [...dates].sort(([a], [b]) => a.localeCompare(b)).map(([month, counts]) => ({ month, counts }));
  return { timeline, metrics };
}

export function CompetitorsSection({ analysis, isBusy, onAdd, onRemove }: Props) {
  const { competitors } = analysis.insights;
  const [saved, setSaved] = useState<{ source: Analysis; peers: Analysis[]; failures: number }>();
  useEffect(() => {
    if (competitors.competitors.length === 0) return;
    const controller = new AbortController();
    void Promise.allSettled(competitors.competitors.map(({ id }) => fetchAnalysis(id, controller.signal))).then((results) => {
      if (controller.signal.aborted) return;
      const peers = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
      setSaved({ source: analysis, peers, failures: results.length - peers.length });
    });
    return () => controller.abort();
  }, [analysis, competitors.competitors]);

  const snapshot = saved?.source === analysis ? saved : undefined;
  const { timeline, metrics } = compareSnapshots([analysis, ...(snapshot?.peers ?? [])]);
  const series = new Map(competitors.brands.map((brand) => [brand.id, brandSeries(brand)]));

  return (
    <div className="stack-cards">
      <CompetitorManager brand={analysis.brand.name} competitors={competitors.competitors} isBusy={isBusy} onAdd={onAdd} onRemove={onRemove} />
      {competitors.competitors.length > 0 && (
        <>
          {!snapshot && <p className="muted" role="status">Loading saved competitor details…</p>}
          {!!snapshot?.failures && <p className="notice notice-warning" role="status">Some saved competitor details could not be loaded.</p>}
          <ComparisonTable brands={competitors.brands} themes={competitors.themes} metrics={metrics} />
          <TimelineChart title="Monthly mentions by brand" timeline={timeline}
            getSeries={(id) => series.get(id) ?? { name: "Unknown brand", color: "#a0aec3" }} />
          <div className="pair">
            <ShareOfVoice brands={competitors.brands} />
            <GroupedEngagement brands={competitors.brands} metrics={metrics} />
          </div>
          <SentimentCompare brands={competitors.brands} />
          <ComplaintHeatmap brands={competitors.brands} themes={competitors.themes} />
          {competitors.hasEnoughData ? (
            <GapAnalysis gaps={competitors.gaps} />
          ) : (
            <section className="card"><h3>Gap analysis</h3><p className="muted">The comparison needs more classified feedback.</p></section>
          )}
        </>
      )}
    </div>
  );
}
