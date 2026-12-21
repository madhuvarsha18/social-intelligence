import type { Analysis, Post } from "../api";
import { dashboardData } from "../analysisData";
import { compactNumber } from "../format";
import { Icon, type IconName } from "../Icon";
import { platformLabel } from "../platform";
import { ComplaintHeatmap } from "./ComplaintHeatmap";
import { ComplaintsSection } from "./ComplaintsSection";
import { CompetitorsSection } from "./CompetitorsSection";
import { Discussions } from "./Discussions";
import { KpiTiles } from "./KpiTiles";
import { NewsCard } from "./NewsCard";
import { RankedBars } from "./RankedBars";
import { sectionIcon, type SectionId } from "./SectionNav";
import { SentimentCard } from "./SentimentCard";
import { PlatformEngagement, SourceDistribution } from "./SourcePanels";
import { TimelineChart } from "./TimelineChart";

interface Props {
  analysis: Analysis | null;
  error: string;
  isLoading: boolean;
  view: Exclude<SectionId, "saved-searches">;
  onNavigate: (section: SectionId) => void;
  onAddCompetitor: (name: string, location: string) => void;
  onRemoveCompetitor: (competitorId: string) => void;
  onRefreshCompetitors: () => void;
  onCollectCompetitor: (competitorId: string) => void;
}

export function EmptyState({ icon, title, description }: { icon: IconName; title: string; description: string }) {
  return (
    <div className="section-empty">
      <span className="empty-icon"><Icon name={icon} /></span>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  );
}

function CollectionState({ analysis, error, isLoading, mentions }: Pick<Props, "analysis" | "error" | "isLoading"> & { mentions?: number }) {
  const failed = analysis?.sources?.filter(({ isSuccessful }) => !isSuccessful) ?? [];
  const warnings = [
    failed.length > 0 && `Unavailable sources: ${failed.map(({ platform, unavailableReason }) =>
      `${platformLabel(platform)}${unavailableReason ? ` (${unavailableReason})` : ""}`).join(", ")}.`,
    analysis?.isSentimentComplete === false && "Comment or sentiment coverage is incomplete.",
    analysis?.isNewsComplete === false && "News could not be refreshed.",
    analysis?.isCompetitorsComplete === false && "Some competitors could not be refreshed.",
    analysis?.sources?.some(({ relevancePending, pendingReview }) => relevancePending || (pendingReview ?? 0) > 0)
      && "Unverified mentions are held out of the analysis.",
    analysis?.relevance?.legacyPending && (() => {
      const counts = analysis.relevance?.legacyCounts;
      return counts
        ? `Older content awaiting relevance review is excluded (${counts.posts} posts, ${counts.comments} comments, ${counts.news} news).`
        : "Older content awaiting relevance review is excluded.";
    })(),
  ].filter(Boolean);

  return (
    <>
      <div role="status">
        {isLoading && (
          <div className="notice"><span className="loading-indicator" aria-hidden="true" />
            <strong>Loading hospital intelligence</strong>
            <span>{analysis ? `Showing stored results for ${analysis.brand.name} while the request runs.` : "A new collection can take a minute or more."}</span>
          </div>
        )}
        {!isLoading && !error && analysis && mentions === 0 && (
          <div className="notice"><strong>No relevant mentions found</strong><span>Zero posts in the collected sample passed the relevance checks.</span></div>
        )}
        {!isLoading && !error && analysis && mentions !== 0 && (
          <span className="sr-only">Analysis loaded for {analysis.brand.name}.</span>
        )}
      </div>
      {error && (
        <div className="notice notice-error" role="alert">
          <strong>{/limit reached/i.test(error) ? "API usage limit reached" : "Unable to retrieve data"}</strong>
          <span>{error}{analysis && " Showing the last loaded analysis."}</span>
        </div>
      )}
      {!isLoading && warnings.length > 0 && (
        <div className="notice notice-warning" role="status"><strong>Partial coverage</strong><span>{warnings.join(" ")}</span></div>
      )}
    </>
  );
}

function Keywords({ trends }: { trends?: Analysis["insights"]["trends"] }) {
  return (
    <>
      <RankedBars title="Frequent keywords" note="Mentions containing each keyword" items={trends?.terms} />
      <RankedBars title="Reddit communities" note="Mentions per subreddit" items={trends?.communities} prefix="r/" />
    </>
  );
}

function withUnits(posts: Post[] | undefined, identity: Analysis["identity"]) {
  const units = new Map(identity?.units.map(({ id, name }) => [id, name]));
  return posts?.map((post) => {
    const id = post.relevance?.matchedHospitalUnitId;
    return id && units.has(id) ? { ...post, hospitalUnit: units.get(id) } : post;
  });
}

function Overview({ analysis, data, isLoading, error, onNavigate }: Pick<Props, "analysis" | "isLoading" | "error" | "onNavigate"> & {
  data?: ReturnType<typeof dashboardData>;
}) {
  const insights = analysis?.insights;
  const competitors = insights?.competitors.competitors.filter((peer) => peer.status === "operational") ?? [];

  return (
    <>
      {!analysis && !isLoading && !error && (
        <section className="overview-start">
          <span className="empty-icon"><Icon name="overview" /></span>
          <div>
            <h2>Start your reputation overview</h2>
            <p>Run an analysis for MGM Healthcare, Chennai, or open a saved search to review earlier results.</p>
          </div>
          <button type="button" className="secondary" onClick={() => onNavigate("saved-searches")}>
            <Icon name="bookmark" /> Saved searches
          </button>
        </section>
      )}
      <KpiTiles sources={data?.sources} mentions={data?.mentions} isLoading={isLoading} />
      <div className="volume-grid">
        <TimelineChart timeline={data?.timeline} />
        <SentimentCard sentiment={insights?.sentiment} incomplete={analysis?.isSentimentComplete === false} compact />
      </div>
      <div className="pair">
        <SourceDistribution sources={data?.sources} mentions={data?.mentions} />
        <RankedBars title="Reported concerns" note="Most frequent categorised complaint themes"
          items={insights?.complaints.categories.slice(0, 5).map(({ label, count }) => ({ label, count }))}
          emptyText={insights ? "No categorised concerns available." : "Complaint themes appear after analysis."} />
      </div>
      {insights && (
        <>
          <PlatformEngagement sources={data?.sources} />
          <div className="pair">
            <section className="card">
              <div className="card-head">
                <h2>Tracked competitors</h2>
                <button type="button" className="text-button" onClick={() => onNavigate("competitors")}>
                  View comparison <Icon name="chevron" />
                </button>
              </div>
              {competitors.length ? (
                <ul className="peer-summary">
                  {competitors.map((peer) => (
                    <li key={peer.id}>
                      <strong>{peer.name}</strong>
                      <span className="muted">{peer.location ?? "Location unavailable"}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="panel-empty">No comparison organisations available.</p>}
            </section>
            <NewsCard news={insights.trends.news} incomplete={analysis?.isNewsComplete === false} preview
              onOpen={() => onNavigate("news")} />
          </div>
          <Discussions topPosts={withUnits(insights.topPosts, analysis?.identity)} recentPosts={withUnits(analysis?.recentPosts, analysis?.identity)} recentPreview
            onOpen={() => onNavigate("discussions")} />
        </>
      )}
    </>
  );
}

function SectionContent({ analysis, data, error, isLoading, view, onNavigate, onAddCompetitor, onRemoveCompetitor, onRefreshCompetitors, onCollectCompetitor }: Props & {
  data?: ReturnType<typeof dashboardData>;
}) {
  if (view === "overview") return <Overview {...{ analysis, data, error, isLoading, onNavigate }} />;

  if (!analysis) {
    if (isLoading) return null;
    return (
      <section className="card">
        <EmptyState icon={sectionIcon(view)} title={error ? "Analysis unavailable" : "No analysis selected"}
          description={error ? "Run the search again or open a saved analysis." : "Run an analysis or open a saved search to see this section."} />
      </section>
    );
  }

  const { insights } = analysis;
  switch (view) {
    case "sentiment":
      return <SentimentCard sentiment={insights.sentiment} concerns={insights.complaints.categories}
        recentPosts={analysis.recentPosts} incomplete={analysis.isSentimentComplete === false} />;
    case "competitors":
      return <CompetitorsSection analysis={analysis} isBusy={isLoading}
        onAdd={onAddCompetitor} onRemove={onRemoveCompetitor} onRefresh={onRefreshCompetitors} onCollect={onCollectCompetitor} />;
    case "complaints":
      return (
        <>
          <ComplaintsSection complaints={insights.complaints} incomplete={analysis.isSentimentComplete === false} />
          {insights.competitors.competitors.length > 0 && (
            <ComplaintHeatmap brands={insights.competitors.brands} themes={insights.competitors.themes}
              minComplaints={insights.competitors.methodology.rules.minComplaints} minCoverage={insights.competitors.methodology.rules.minCoverage} />
          )}
        </>
      );
    case "trends":
      return <><TimelineChart timeline={data?.timeline} /><div className="pair"><Keywords trends={insights.trends} /></div></>;
    case "news":
      return <NewsCard news={insights.trends.news} incomplete={analysis.isNewsComplete === false} />;
    case "discussions":
      return <Discussions topPosts={withUnits(insights.topPosts, analysis.identity)} recentPosts={withUnits(analysis.recentPosts, analysis.identity)} />;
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
