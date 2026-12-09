export const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "complaints", label: "Complaints" },
  { id: "trends", label: "Trends" },
  { id: "competitors", label: "Competitors" },
] as const;

export function SectionNav() {
  return (
    <nav className="sections" aria-label="Dashboard sections">
      {SECTIONS.map((section) => (
        <button key={section.id} onClick={() => document.getElementById(section.id)?.scrollIntoView({ behavior: "smooth" })}>
          {section.label}
        </button>
      ))}
    </nav>
  );
}
