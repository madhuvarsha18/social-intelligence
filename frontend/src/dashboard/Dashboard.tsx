import type { Analysis } from "../api";
import { dashboardData } from "../analysisData";
import { Icon } from "../Icon";
import { platformLabel } from "../platform";
import { ComplaintHeatmap } from "./ComplaintHeatmap";
import { ComplaintsSection } from "./ComplaintsSection";
import { CompetitorsSection } from "./CompetitorsSection";
import { Discussions } from "./Discussions";
import { KpiTiles } from "./KpiTiles";
import { NewsCard } from "./NewsCard";
import { RankedBars } from "./RankedBars";
import type { SectionId } from "./SectionNav";
import { SentimentCard } from "./SentimentCard";
import { PlatformEngagement, SourceDistribution } from "./SourcePanels";
import { TimelineChart } from "./TimelineChart";

interface Props {
  analysis: Analysis | null;
  error: string;
  isLoading: boolean;
  view: Exclude<SectionId, "saved-searches">;
  onAddCompetitor: (name: string, location: string) => void;
  onRemoveCompetitor: (competitorId: string) => void;
}

function CollectionState({ analysis, error, isLoading, mentions }: Pick<Props, "analysis" | "error" | "isLoading"> & { mentions?: number }) {
  const brand = analysis?.brand.name;
  const failed = analysis?.sources?.filter(({ isSuccessful }) => !isSuccessful) ?? [];
  const warnings = [
    failed.length > 0 && `Unavailable sources: ${failed.map(({ platform }) => platformLabel(platform)).join(", ")}.`,
    analysis?.isSentimentComplete === false && "Comment or sentiment coverage is incomplete.",
    analysis?.isNewsComplete === false && "News could not be refreshed.",
    analysis?.isCompetitorsComplete === false && "Some competitors could not be refreshed.",
  ].filter(Boolean);

  return (
    <>
      <div role="status">
        {isLoading && (
          <div className="notice"><strong>Loading analysis</strong><span>{brand ? `Showing stored results for ${brand} during this request.` : "A new search can take a minute or more."}</span></div>
        )}
        {!isLoading && !error && analysis && mentions === 0 && (
          <div className="notice"><strong>No mentions found</strong><span>Any saved news, feedback and competitor results are still available.</span></div>
        )}
        {!isLoading && !error && analysis && mentions !== 0 && <span className="sr-only">Analysis loaded for {brand}.</span>}
      </div>
      {error && <div className="notice notice-error" role="alert"><strong>Request failed</strong><span>{error}</span></div>}
      {!isLoading && warnings.length > 0 && (
        <div className="notice notice-warning" role="status"><strong>Partial analysis</strong><span>{warnings.join(" ")}</span></div>
      )}
    </>
  );
}

function Keywords({ trends }: { trends?: Analysis["insights"]["trends"] }) {
  return (
    <>
      <RankedBars title="Frequent keywords" note="Mentions containing each keyword" items={trends?.terms} />
      <RankedBars title="Top subreddit communities" note="Reddit mentions per community" items={trends?.communities} prefix="r/" />
    </>
  );
}

function SectionContent({ analysis, data, isLoading, view, onAddCompetitor, onRemoveCompetitor }: Props & {
  data?: ReturnType<typeof dashboardData>;
}) {
  const insights = analysis?.insights;
  const trends = insights?.trends;
  const discussionProps = { topPosts: insights?.topPosts, recentPosts: analysis?.recentPosts };

  if (view === "overview") {
    return (
      <>
        <KpiTiles sources={data?.sources} mentions={data?.mentions} isLoading={isLoading} />
        <div className="volume-grid">
          <TimelineChart timeline={data?.timeline} />
          <SourceDistribution sources={data?.sources} mentions={data?.mentions} />
        </div>
        <div className="detail-grid">
          <Keywords trends={trends} />
          <PlatformEngagement sources={data?.sources} />
        </div>
        <div className="overview-extra">
          <SentimentCard sentiment={insights?.sentiment} compact />
          <Discussions {...discussionProps} recentPreview />
        </div>
      </>
    );
  }

  if (!insights || !analysis) {
    return (
      <section className="card section-empty">
        <span className="empty-icon"><Icon name="search" /></span>
        <h3>No entity selected</h3>
        <p className="muted">Analyse an entity or open a saved search to populate this section.</p>
      </section>
    );
  }

  switch (view) {
    case "sentiment":
      return <SentimentCard sentiment={insights.sentiment} concerns={insights.complaints.categories} recentPosts={analysis.recentPosts} />;
    case "competitors":
      return <CompetitorsSection analysis={analysis} isBusy={isLoading}
        onAdd={onAddCompetitor} onRemove={onRemoveCompetitor} />;
    case "complaints":
      return (
        <>
          <ComplaintsSection complaints={insights.complaints} />
          {insights.competitors.competitors.length > 0 && (
            <ComplaintHeatmap brands={insights.competitors.brands} themes={insights.competitors.themes} />
          )}
        </>
      );
    case "trends":
      return <><TimelineChart timeline={data?.timeline} /><div className="pair"><Keywords trends={trends} /></div></>;
    case "news":
      return <NewsCard news={insights.trends.news} />;
    case "discussions":
      return <Discussions {...discussionProps} />;
  }
}

export function Dashboard(props: Props) {
  const data = props.analysis ? dashboardData(props.analysis) : undefined;
  return (
    <>
      <CollectionState analysis={props.analysis} error={props.error} isLoading={props.isLoading} mentions={data?.mentions} />
      <div id="dashboard-content" className="dashboard" data-view={props.view} aria-busy={props.isLoading}>
        <SectionContent key={`${props.analysis?.brand._id}-${props.view}`} {...props} data={data} />
      </div>
    </>
  );
}
