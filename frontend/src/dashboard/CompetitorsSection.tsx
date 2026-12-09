import type { Competitors } from "../api";
import { ComplaintHeatmap } from "./ComplaintHeatmap";
import { ReachChart, SentimentCompare } from "./CompareCharts";
import { CompetitorManager } from "./CompetitorManager";
import { GapAnalysis } from "./GapAnalysis";

interface Props {
  competitors: Competitors;
  isBusy: boolean;
  onAdd: (name: string, location: string) => void;
  onRemove: (competitorId: string) => void;
}

export function CompetitorsSection({ competitors, isBusy, onAdd, onRemove }: Props) {
  return (
    <div className="stack-cards">
      <CompetitorManager competitors={competitors.competitors} isBusy={isBusy} onAdd={onAdd} onRemove={onRemove} />
      {competitors.competitors.length > 0 && (
        <>
          <p className="muted">
            Competitors are sampled more lightly than your brand. Videos published by the brands themselves tend to read
            as positive, so compare complaints and gaps rather than relying on one number.
          </p>
          <div className="pair">
            <ReachChart brands={competitors.brands} />
            <SentimentCompare brands={competitors.brands} />
          </div>
          <ComplaintHeatmap brands={competitors.brands} themes={competitors.themes} />
          {competitors.hasEnoughData ? (
            <GapAnalysis gaps={competitors.gaps} />
          ) : (
            <section className="card"><h3>Gap analysis</h3><p className="muted">Not enough labelled data yet to compare. Press Analyse to collect more.</p></section>
          )}
        </>
      )}
    </div>
  );
}
