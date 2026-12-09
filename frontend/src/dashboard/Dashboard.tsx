import type { ReactNode } from "react";
import type { Analysis } from "../api";
import { platformLabel } from "../platform";
import { ComplaintsSection } from "./ComplaintsSection";
import { CompetitorsSection } from "./CompetitorsSection";
import { Discussions } from "./Discussions";
import { KpiTiles } from "./KpiTiles";
import { NewsCard } from "./NewsCard";
import { RankedBars } from "./RankedBars";
import { SectionNav } from "./SectionNav";
import { SentimentCard } from "./SentimentCard";
import { TimelineChart } from "./TimelineChart";

interface Props {
  analysis: Analysis;
  isBusy: boolean;
  onAddCompetitor: (name: string, location: string) => void;
  onRemoveCompetitor: (competitorId: string) => void;
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Notices({ analysis }: { analysis: Analysis }) {
  const failed = analysis.sources?.filter((source) => !source.isSuccessful) ?? [];
  const problems = [
    failed.length > 0 && `Could not collect from ${failed.map((source) => platformLabel(source.platform)).join(", ")}.`,
    analysis.isSentimentComplete === false && "Comments or sentiment could not be completed.",
    analysis.isNewsComplete === false && "News could not be fetched.",
    analysis.isCompetitorsComplete === false && "Some competitors could not be refreshed.",
  ].filter(Boolean);
  return problems.length === 0 ? null : <p className="notice">{problems.join(" ")} Try Analyse again.</p>;
}

export function Dashboard({ analysis, isBusy, onAddCompetitor, onRemoveCompetitor }: Props) {
  const { brand, platforms, insights, recentPosts } = analysis;
  if (platforms.length === 0) {
    return <><h1 className="brand-name">{brand.name}</h1><Notices analysis={analysis} /><p>No mentions found yet.</p></>;
  }
  const { trends } = insights;
  return (
    <>
      <h2 className="brand-name">{brand.name}</h2>
      <Notices analysis={analysis} />
      <SectionNav />
      <div className="dashboard">
        <Section id="overview" title="Overview">
          <p className="muted">Based on a sample of posts and videos collected so far from the connected platforms.</p>
          <div className="stack-cards">
            <KpiTiles platforms={platforms} />
            <SentimentCard sentiment={insights.sentiment} />
            <Discussions key={brand._id} topPosts={insights.topPosts} recentPosts={recentPosts} />
          </div>
        </Section>
        <Section id="complaints" title="Complaints">
          <ComplaintsSection complaints={insights.complaints} />
        </Section>
        <Section id="trends" title="Trends">
          <div className="stack-cards">
            <NewsCard news={trends.news} />
            <TimelineChart timeline={trends.timeline} />
            <div className="pair">
              <RankedBars title="Frequent words" note="Mentions containing each word" items={trends.terms} />
              <RankedBars title="Top subreddits" note="Reddit mentions per community" items={trends.communities} prefix="r/" />
            </div>
          </div>
        </Section>
        <Section id="competitors" title="Competitors">
          <CompetitorsSection competitors={insights.competitors} isBusy={isBusy} onAdd={onAddCompetitor} onRemove={onRemoveCompetitor} />
        </Section>
      </div>
    </>
  );
}
