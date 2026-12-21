import type { ComparedBrand, Competitors } from "../api";
import { BrandLabel } from "./CompareCharts";

export function ComplaintHeatmap({ brands, themes, minComplaints, minCoverage }: {
  brands: ComparedBrand[];
  themes: Competitors["themes"];
  minComplaints: number;
  minCoverage: number;
}) {
  const reportedThemes = themes.filter(({ id }) => brands.some((brand) => (brand.complaints[id] ?? 0) > 0));
  return (
    <section className="card">
      <h2>Complaint themes by organisation</h2>
      <p className="muted">Darker cells indicate a higher share of complaints. Comparable shares require at least {minComplaints} complaints per organisation.</p>
      {reportedThemes.length === 0 ? (
        <p className="panel-empty">No comparable complaint themes available.</p>
      ) : (
        <div className="scroll" tabIndex={0} role="region" aria-label="Complaint comparison heatmap">
          <table className="heat">
            <thead>
              <tr>
                <th scope="col">Theme</th>
                {brands.map((brand) => (
                  <th scope="col" key={brand.id}><BrandLabel brand={brand} /><br /><span className="muted">n={brand.complaintTotal}</span></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reportedThemes.map((theme) => (
                <tr key={theme.id}>
                  <th scope="row">{theme.label}</th>
                  {brands.map((brand) => {
                    const share = brand.complaintTotal < minComplaints || !brand.sentimentSufficient
                      || !brand.sentiment.negative || brand.complaintTotal / brand.sentiment.negative < minCoverage ? null
                      : Math.round(((brand.complaints[theme.id] ?? 0) / brand.complaintTotal) * 100);
                    return (
                      <td key={brand.id} className="cell" style={{ ["--level" as string]: `${share ?? 0}%` }}>
                        {share === null ? <span className="muted" title="Too few complaints to compare">too few</span> : `${share}%`}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
