import { useState } from "react";
import { addCompetitor, fetchAnalysis, removeCompetitor, runAnalysis } from "./api";
import { Dashboard } from "./dashboard/Dashboard";
import { SectionNav, sectionTitle, type SectionId } from "./dashboard/SectionNav";
import { Icon } from "./Icon";
import { platformId } from "./platform";
import { PlatformLabel } from "./PlatformLabel";
import { SearchForm } from "./SearchForm";
import { useAnalysis } from "./useAnalysis";

export function App() {
  const { brands, brandsError, analysis, error, isLoading, load } = useAnalysis();
  const [activeSection, setActiveSection] = useState<SectionId>("overview");
  const view = activeSection === "saved-searches" ? "overview" : activeSection;
  const brand = analysis?.brand;
  const sources = analysis?.sources;

  function openSection(section: SectionId) {
    setActiveSection(section);
    const target = document.getElementById(section === "saved-searches" ? section : "workspace");
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start" });
  }

  return (
    <div className="terminal-layout">
      <a className="skip-link" href="#workspace" onClick={(event) => {
        event.preventDefault();
        openSection("overview");
      }}>Skip to workspace</a>
      <aside className="sidebar">
        <div className="sidebar-inner">
          <header className="brand">
            <span className="brand-mark"><Icon name="activity" /></span>
            <h1>Market Intelligence <span>Terminal</span></h1>
          </header>
          <SectionNav active={activeSection} onNavigate={openSection} />
          <section id="saved-searches" className="saved-section" tabIndex={-1} aria-labelledby="saved-heading">
            <div className="sidebar-heading">
              <h2 id="saved-heading">Saved searches</h2>
              {brands && brands.length > 0 && <span className="numeric muted">{brands.length}</span>}
            </div>
            {brandsError && <p className="sidebar-message" role="alert">{brandsError}</p>}
            {brands === null && !brandsError && <p className="sidebar-message" role="status">Loading saved searches…</p>}
            {brands?.length === 0 && !brandsError && <p className="sidebar-message">Your analysed entities will appear here.</p>}
            {brands && brands.length > 0 && (
              <ul className="saved-searches">
                {brands.map((brand) => (
                  <li key={brand._id}>
                    <button
                      type="button"
                      aria-current={brand._id === analysis?.brand._id ? "true" : undefined}
                      disabled={isLoading}
                      onClick={() => {
                        openSection("overview");
                        void load(() => fetchAnalysis(brand._id));
                      }}
                    >
                      {brand.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </aside>
      <main id="workspace" className="workspace" tabIndex={-1}>
        <header className="workspace-heading">
          <div>
            {brand && view === "overview" && <p className="eyebrow workspace-label">Market overview</p>}
            <h2>{view === "overview" ? brand?.name ?? "Market overview" : sectionTitle(view)}</h2>
            <p className="workspace-description">
              {view !== "overview" && brand ? brand.name : "Explore social coverage for any entity."}
            </p>
          </div>
          <SearchForm isLoading={isLoading} onSearch={(name, location) => {
            setActiveSection("overview");
            void load(() => runAnalysis(name, location));
          }} />
        </header>
        {brand && (
          <div className="workspace-meta">
            <p className="query"><span className="muted">Search query</span> {brand.searchQuery}</p>
            {sources && (
              <ul className="collection-status" aria-label="Last collection">
                {sources.map(({ platform, isSuccessful }) => (
                  <li data-status={isSuccessful ? "complete" : "failed"} key={platformId(platform)}>
                    <PlatformLabel platform={platform} />
                    <span>{isSuccessful ? "collected" : "unavailable"}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <Dashboard
          view={view} analysis={analysis} error={error} isLoading={isLoading}
          onAddCompetitor={(name, location) => {
            if (brand) return load(() => addCompetitor(brand._id, name, location));
          }}
          onRemoveCompetitor={(competitorId) => {
            if (brand) return load(() => removeCompetitor(brand._id, competitorId));
          }}
        />
      </main>
    </div>
  );
}
