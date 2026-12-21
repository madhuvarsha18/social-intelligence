import { Icon } from "../Icon";

const SECTIONS = [
  { id: "overview", name: "Executive Overview", icon: "overview" },
  { id: "sentiment", name: "Public Sentiment", icon: "activity" },
  { id: "complaints", name: "Patient Experience", icon: "heart" },
  { id: "competitors", name: "Competitor Intelligence", icon: "compare" },
  { id: "trends", name: "Trends & Insights", icon: "trend" },
  { id: "news", name: "Media Coverage", icon: "news" },
  { id: "discussions", name: "Social Discussions", icon: "comments" },
  { id: "saved-searches", name: "Saved Searches", icon: "bookmark" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];
export const sectionTitle = (id: SectionId) => SECTIONS.find((section) => section.id === id)?.name;
export const sectionIcon = (id: SectionId) => SECTIONS.find((section) => section.id === id)?.icon ?? "overview";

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
