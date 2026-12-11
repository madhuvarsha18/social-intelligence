import { useState, type FormEvent } from "react";
import {
  addCompetitor,
  fetchAnalysis,
  fetchBrands,
  removeCompetitor,
  runAnalysis,
} from "./api";
import { Dashboard } from "./dashboard/Dashboard";
import {
  SectionNav,
  sectionTitle,
  type SectionId,
} from "./dashboard/SectionNav";
import { Icon } from "./Icon";
import { platformId } from "./platform";
import { PlatformLabel } from "./PlatformLabel";
import { SearchForm } from "./SearchForm";
import { useAnalysis } from "./useAnalysis";

function MarketDashboard() {
  const {
    brands,
    brandsError,
    analysis,
    error,
    isLoading,
    load,
  } = useAnalysis();

  const [activeSection, setActiveSection] =
    useState<SectionId>("overview");

  const view =
    activeSection === "saved-searches"
      ? "overview"
      : activeSection;

  const brand = analysis?.brand;
  const sources = analysis?.sources;

  function openSection(section: SectionId) {
    setActiveSection(section);

    const target = document.getElementById(
      section === "saved-searches"
        ? section
        : "workspace"
    );

    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start" });
  }

  return (
    <div className="terminal-layout">
      <a
        className="skip-link"
        href="#workspace"
        onClick={(event) => {
          event.preventDefault();
          openSection("overview");
        }}
      >
        Skip to workspace
      </a>

      <aside className="sidebar">
        <div className="sidebar-inner">
          <header className="brand">
            <span className="brand-mark">
              <Icon name="activity" />
            </span>

            <h1>
              Market Intelligence <span>Terminal</span>
            </h1>
          </header>

          <SectionNav
            active={activeSection}
            onNavigate={openSection}
          />

          <section
            id="saved-searches"
            className="saved-section"
            tabIndex={-1}
            aria-labelledby="saved-heading"
          >
            <div className="sidebar-heading">
              <h2 id="saved-heading">Saved searches</h2>

              {brands && brands.length > 0 && (
                <span className="numeric muted">
                  {brands.length}
                </span>
              )}
            </div>

            {brandsError && (
              <p className="sidebar-message" role="alert">
                {brandsError}
              </p>
            )}

            {brands === null && !brandsError && (
              <p className="sidebar-message" role="status">
                Loading saved searches…
              </p>
            )}

            {brands?.length === 0 && !brandsError && (
              <p className="sidebar-message">
                Your analysed entities will appear here.
              </p>
            )}

            {brands && brands.length > 0 && (
              <ul className="saved-searches">
                {brands.map((brand) => (
                  <li key={brand._id}>
                    <button
                      type="button"
                      aria-current={
                        brand._id === analysis?.brand._id
                          ? "true"
                          : undefined
                      }
                      disabled={isLoading}
                      onClick={() => {
                        openSection("overview");
                        void load(() =>
                          fetchAnalysis(brand._id)
                        );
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

      <main
        id="workspace"
        className="workspace"
        tabIndex={-1}
      >
        <header className="workspace-heading">
          <div>
            {brand && view === "overview" && (
              <p className="eyebrow workspace-label">
                Market overview
              </p>
            )}

            <h2>
              {view === "overview"
                ? brand?.name ?? "Market overview"
                : sectionTitle(view)}
            </h2>

            <p className="workspace-description">
              {view !== "overview" && brand
                ? brand.name
                : "Explore social coverage for any entity."}
            </p>
          </div>

          <SearchForm
            isLoading={isLoading}
            onSearch={(name, location) => {
              setActiveSection("overview");

              void load(() =>
                runAnalysis(name, location)
              );
            }}
          />
        </header>

        {brand && (
          <div className="workspace-meta">
            <p className="query">
              <span className="muted">Search query</span>{" "}
              {brand.searchQuery}
            </p>

            {sources && (
              <ul
                className="collection-status"
                aria-label="Last collection"
              >
                {sources.map(
                  ({ platform, isSuccessful }) => (
                    <li
                      data-status={
                        isSuccessful
                          ? "complete"
                          : "failed"
                      }
                      key={platformId(platform)}
                    >
                      <PlatformLabel platform={platform} />

                      <span>
                        {isSuccessful
                          ? "collected"
                          : "unavailable"}
                      </span>
                    </li>
                  )
                )}
              </ul>
            )}
          </div>
        )}

        <Dashboard
          view={view}
          analysis={analysis}
          error={error}
          isLoading={isLoading}
          onAddCompetitor={(name, location) => {
            if (brand) {
              return load(() =>
                addCompetitor(
                  brand._id,
                  name,
                  location
                )
              );
            }
          }}
          onRemoveCompetitor={(competitorId) => {
            if (brand) {
              return load(() =>
                removeCompetitor(
                  brand._id,
                  competitorId
                )
              );
            }
          }}
        />
      </main>
    </div>
  );
}

// Dashboard authentication
export function App() {
  const [authenticated, setAuthenticated] =
    useState(false);

  const [password, setPassword] = useState(
    () =>
      sessionStorage.getItem("dashboard_password") ?? ""
  );

  const [loginError, setLoginError] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();

    if (isVerifying || !password) return;

    setLoginError("");
    setIsVerifying(true);

    sessionStorage.setItem(
      "dashboard_password",
      password
    );

    try {
      // Verify password against the backend
      await fetchBrands();

      setAuthenticated(true);
      setPassword("");
    } catch (error) {
      sessionStorage.removeItem("dashboard_password");

      setLoginError(
        error instanceof Error
          ? error.message
          : "Unable to authenticate."
      );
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

  // Keep local development password-free
  if (authenticated || import.meta.env.DEV) {
    return (
      <>
        <MarketDashboard />

        {!import.meta.env.DEV && (
          <button
            type="button"
            onClick={handleLogout}
            style={{
              position: "fixed",
              bottom: "20px",
              right: "20px",
              zIndex: 1000,
              background: "#141e2e",
              color: "#e7edf5",
              border: "1px solid #26364d",
              borderRadius: "6px",
              padding: "10px 18px",
              cursor: "pointer",
            }}
          >
            Sign out
          </button>
        )}
      </>
    );
  }

  // Password entry screen
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "#080d17",
        color: "#e7edf5",
        padding: "24px",
        boxSizing: "border-box",
      }}
    >
      <form
        onSubmit={handleLogin}
        style={{
          width: "100%",
          maxWidth: "400px",
          boxSizing: "border-box",
          background: "#101827",
          border: "1px solid #202c3d",
          borderRadius: "14px",
          padding: "36px",
        }}
      >
        <div
          style={{
            color: "#60a5fa",
            fontSize: "12px",
            letterSpacing: "2px",
            marginBottom: "16px",
          }}
        >
          RESTRICTED WORKSPACE
        </div>

        <h1
          style={{
            fontSize: "27px",
            lineHeight: 1.3,
            marginBottom: "12px",
          }}
        >
          Market Intelligence Terminal
        </h1>

        <p
          style={{
            color: "#8996aa",
            fontSize: "14px",
            marginBottom: "28px",
          }}
        >
          Enter your team access password to continue.
        </p>

        <label htmlFor="dashboard-password">
          Access password
        </label>

        <input
          id="dashboard-password"
          type="password"
          value={password}
          onChange={(event) =>
            setPassword(event.target.value)
          }
          placeholder="Enter password"
          autoComplete="current-password"
          disabled={isVerifying}
          required
          style={{
            width: "100%",
            boxSizing: "border-box",
            marginTop: "8px",
            marginBottom: "16px",
            padding: "13px",
            background: "#080d17",
            color: "#e7edf5",
            border: "1px solid #26364d",
            borderRadius: "7px",
          }}
        />

        {loginError && (
          <p
            role="alert"
            style={{
              color: "#f87171",
              fontSize: "13px",
              marginBottom: "16px",
            }}
          >
            {loginError}
          </p>
        )}

        <button
          type="submit"
          disabled={isVerifying || !password}
          style={{
            width: "100%",
            padding: "13px",
            background: "#2563eb",
            color: "#ffffff",
            border: "none",
            borderRadius: "7px",
            fontWeight: 600,
            cursor: isVerifying ? "wait" : "pointer",
            opacity:
              isVerifying || !password ? 0.6 : 1,
          }}
        >
          {isVerifying
            ? "Verifying..."
            : "Access terminal"}
        </button>

        <p
          style={{
            textAlign: "center",
            color: "#64748b",
            fontSize: "11px",
            marginTop: "24px",
          }}
        >
          Authorised personnel only
        </p>
      </form>
    </div>
  );
}