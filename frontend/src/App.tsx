import { useEffect, useRef, useState, type FormEvent } from "react";
import { addCompetitor, collectCompetitor, fetchAnalysis, fetchBrands, refreshCompetitors, removeCompetitor, runAnalysis } from "./api";
import { Dashboard, EmptyState } from "./dashboard/Dashboard";
import { SectionNav, sectionTitle, type SectionId } from "./dashboard/SectionNav";
import { Icon } from "./Icon";
import { CollectionReview } from "./dashboard/CollectionReview";
import { SearchForm } from "./SearchForm";
import { TopBar } from "./TopBar";
import { useAnalysis } from "./useAnalysis";

const brandLogo = import.meta.env.BASE_URL + "mgm-healthcare.webp";

function WorkspaceBrand() {
  return (
    <div className="workspace-brand">
      <img src={brandLogo} alt="" width="174" height="102" />
      <div>
        <strong>MGM Healthcare<br /> Intelligence</strong>
        <span>Reputation &amp; Market Intelligence</span>
      </div>
    </div>
  );
}

function IntelligenceWorkspace({ onSignOut }: { onSignOut?: () => void }) {
  const { brands, brandsError, analysis, error, isLoading, load } = useAnalysis();
  const [activeSection, setActiveSection] = useState<SectionId>("overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const sectionRequested = useRef(false);
  const brand = analysis?.brand;

  useEffect(() => {
    if (!sectionRequested.current) return;
    sectionRequested.current = false;
    heading.current?.focus();
  }, [activeSection]);

  function openSection(section: SectionId) {
    setMenuOpen(false);
    if (section === activeSection) {
      heading.current?.focus();
    } else {
      sectionRequested.current = true;
      setActiveSection(section);
    }
  }

  return (
    <div className="app-layout">
      <a className="skip-link" href="#workspace" onClick={(event) => {
        event.preventDefault();
        heading.current?.focus();
      }}>Skip to workspace</a>

      <aside className="sidebar" onKeyDown={(event) => {
        if (event.key === "Escape" && menuOpen) {
          setMenuOpen(false);
          menuButton.current?.focus();
        }
      }}>
        <div className="sidebar-inner">
          <header className="sidebar-brand">
            <WorkspaceBrand />
            <button ref={menuButton} className="menu-button secondary" type="button"
              aria-expanded={menuOpen} aria-controls="sidebar-content"
              aria-label={menuOpen ? "Close navigation" : "Open navigation"}
              onClick={() => setMenuOpen(!menuOpen)}>
              <Icon name={menuOpen ? "close" : "menu"} />
            </button>
          </header>
          <div id="sidebar-content" className="sidebar-content" data-open={menuOpen}>
            <SectionNav active={activeSection} onNavigate={openSection} />
            <footer className="sidebar-footer">
              <span className="sidebar-note">Independent pitch prototype</span>
              {onSignOut && (
                <button className="sign-out" type="button" onClick={onSignOut}>
                  <Icon name="logout" /> Sign out
                </button>
              )}
            </footer>
          </div>
        </div>
      </aside>

      <main id="workspace" className="workspace">
        <header className="workspace-heading">
          <div className="workspace-title">
            <h1 ref={heading} tabIndex={-1}>{sectionTitle(activeSection)}</h1>
            {activeSection === "overview" ? (
              <p>Monitor public coverage, feedback and engagement for healthcare organisations.</p>
            ) : activeSection === "saved-searches" ? (
              <p>Open a previous analysis without starting a new collection.</p>
            ) : (
              <p>{brand?.name ?? "Choose an organisation to view its intelligence."}</p>
            )}
          </div>
          <TopBar />
        </header>

        <div className="search-panel" hidden={activeSection === "saved-searches"}>
          <SearchForm isLoading={isLoading} onSearch={(name, location) => {
            openSection("overview");
            void load(() => runAnalysis(name, location));
          }} />
        </div>

        {activeSection === "saved-searches" ? (
          <section id="saved-searches" className="card saved-panel" aria-label="Saved analyses">
            {brandsError && <p className="notice notice-error" role="alert">{brandsError}</p>}
            {brands === null && !brandsError && <p className="notice" role="status">Loading saved searches…</p>}
            {brands?.length === 0 && !brandsError && (
              <EmptyState icon="bookmark" title="No saved searches" description="Completed analyses will appear here." />
            )}
            {!!brands?.length && (
              <ul className="saved-searches">
                {brands.map((saved) => (
                  <li key={saved._id}>
                    <button type="button" aria-current={saved._id === brand?._id ? "true" : undefined}
                      disabled={isLoading} onClick={() => {
                        openSection("overview");
                        void load(() => fetchAnalysis(saved._id));
                      }}>
                      <span className="row-icon"><Icon name="bookmark" /></span>
                      <span><strong>{saved.name}</strong><span className="muted">{saved.searchQuery}</span></span>
                      <Icon name="chevron" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <>
            {brand && (
              <div className="workspace-meta">
                <div className="entity-context">
                  <strong>{brand.name}</strong>
                  {analysis?.identity?.verified && (
                    <span className="muted">{analysis.identity.units.find(({ id }) => id === analysis.identity?.unitId)?.name ?? analysis.identity.market}</span>
                  )}
                  <span className="muted">Search query · {brand.searchQuery}</span>
                </div>
              </div>
            )}
            {analysis && (activeSection === "overview" || activeSection === "discussions") && (
              <CollectionReview key={analysis.brand._id} analysis={analysis} />
            )}
            <Dashboard view={activeSection} analysis={analysis} error={error} isLoading={isLoading}
              onNavigate={openSection}
              onAddCompetitor={(name, location) => {
                if (brand) return load(() => addCompetitor(brand._id, name, location));
              }}
              onRemoveCompetitor={(competitorId) => {
                if (brand) return load(() => removeCompetitor(brand._id, competitorId));
              }}
              onRefreshCompetitors={() => {
                if (brand) return load(() => refreshCompetitors(brand._id));
              }}
              onCollectCompetitor={(competitorId) => {
                if (brand) return load(() => collectCompetitor(brand._id, competitorId));
              }} />
          </>
        )}
      </main>
    </div>
  );
}

export function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState(() => sessionStorage.getItem("dashboard_password") ?? "");
  const [loginError, setLoginError] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    if (isVerifying || !password) return;

    setLoginError("");
    setIsVerifying(true);
    sessionStorage.setItem("dashboard_password", password);
    try {
      await fetchBrands();
      setAuthenticated(true);
      setPassword("");
    } catch (error) {
      sessionStorage.removeItem("dashboard_password");
      setLoginError(error instanceof Error ? error.message : "Unable to authenticate.");
    } finally {
      setIsVerifying(false);
    }
  }

  function handleLogout() {
    sessionStorage.removeItem("dashboard_password");
    setAuthenticated(false);
    setPassword("");
    setLoginError("");
  }

  if (authenticated || import.meta.env.DEV) {
    return <IntelligenceWorkspace onSignOut={import.meta.env.DEV ? undefined : handleLogout} />;
  }

  return (
    <main className="auth-layout">
      <section className="auth-card" aria-labelledby="auth-heading">
        <header className="auth-brand"><WorkspaceBrand /></header>
        <div className="auth-content">
          <span className="row-icon"><Icon name="lock" /></span>
          <h1 id="auth-heading">Sign in</h1>
          <p>Enter your team access password to open the intelligence workspace.</p>
          <form onSubmit={handleLogin} aria-busy={isVerifying}>
            <label htmlFor="dashboard-password">Access password</label>
            <input id="dashboard-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password" disabled={isVerifying} required
              aria-invalid={loginError ? true : undefined} aria-describedby={loginError ? "login-error" : undefined} />
            {loginError && <p id="login-error" className="notice notice-error" role="alert">{loginError}</p>}
            <button className="primary" type="submit" disabled={isVerifying || !password}>
              {isVerifying ? "Verifying…" : "Sign in"} <Icon name="chevron" />
            </button>
          </form>
        </div>
        <footer>Independent pitch prototype</footer>
      </section>
    </main>
  );
}
