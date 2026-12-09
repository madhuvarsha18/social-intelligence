import { Icon } from "../Icon";

const SECTIONS = [
  { id: "overview", name: "Overview", icon: "overview" },
  { id: "sentiment", name: "Sentiment Analysis", icon: "activity" },
  { id: "competitors", name: "Competitors", icon: "sources" },
  { id: "complaints", name: "Consumer Complaints", icon: "comments" },
  { id: "trends", name: "Trends and Keywords", icon: "search" },
  { id: "news", name: "News", icon: "news" },
  { id: "discussions", name: "Discussions", icon: "comments" },
  { id: "saved-searches", name: "Saved Searches", icon: "bookmark" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];
export const sectionTitle = (id: SectionId) => SECTIONS.find((section) => section.id === id)?.name;

export function SectionNav({ active, onNavigate }: { active: SectionId; onNavigate: (id: SectionId) => void }) {
  return (
    <nav className="workspace-nav" aria-label="Workspace">
      {SECTIONS.map(({ id, name, icon }) => (
        <button key={id} type="button" aria-current={active === id ? "location" : undefined}
          aria-controls={id === "saved-searches" ? id : "dashboard-content"} onClick={() => onNavigate(id)}>
          <Icon name={icon} />{name}
        </button>
      ))}
    </nav>
  );
}
