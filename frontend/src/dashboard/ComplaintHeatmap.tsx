import type { ComparedBrand, Competitors } from "../api";
import { BrandLabel } from "./CompareCharts";

const MIN_COMPLAINTS = 3; // same rule as the gap analysis: fewer complaints give misleading shares

const shareOf = (brand: ComparedBrand, themeId: string) =>
  brand.complaintTotal < MIN_COMPLAINTS ? null : Math.round(((brand.complaints[themeId] ?? 0) / brand.complaintTotal) * 100);

export function ComplaintHeatmap({ brands, themes }: { brands: ComparedBrand[]; themes: Competitors["themes"] }) {
  const reportedThemes = themes.filter(({ id }) => brands.some((brand) => (brand.complaints[id] ?? 0) > 0));
  return (
    <section className="card">
      <h3>Complaint themes by brand</h3>
      <p className="muted">Share of each brand’s complaints by theme. A stronger colour means a higher share. Each brand needs at least three complaints.</p>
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
                    const share = shareOf(brand, theme.id);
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
