import { fetchAnalysis, runAnalysis } from "./api";
import { Dashboard } from "./dashboard/Dashboard";
import { SearchForm } from "./SearchForm";
import { useAnalysis } from "./useAnalysis";

export function App() {
  const { brands, analysis, error, isLoading, load } = useAnalysis();

  return (
    <main>
      <h1>Social Media Intelligence</h1>
      <SearchForm isLoading={isLoading} onSearch={(name, location) => load(() => runAnalysis(name, location))} />
      {brands.length > 0 && (
        <nav>
          <span className="muted">Saved:</span>
          {brands.map((brand) => (
            <button key={brand._id} disabled={isLoading} onClick={() => load(() => fetchAnalysis(brand._id))}>
              {brand.name}
            </button>
          ))}
        </nav>
      )}
      {isLoading && <p role="status">Loading… a new search can take a minute or more.</p>}
      {error && <p className="notice" role="alert">{error}</p>}
      {analysis && <Dashboard analysis={analysis} />}
    </main>
  );
}
