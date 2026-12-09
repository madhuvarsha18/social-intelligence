import type { ComparedBrand, Competitors } from "../api";

const MIN_COMPLAINTS = 3; // same rule as the gap analysis: fewer complaints give misleading shares

const shareOf = (brand: ComparedBrand, themeId: string) =>
  brand.complaintTotal < MIN_COMPLAINTS ? null : Math.round(((brand.complaints[themeId] ?? 0) / brand.complaintTotal) * 100);

export function ComplaintHeatmap({ brands, themes }: { brands: ComparedBrand[]; themes: Competitors["themes"] }) {
  const hasData = brands.some((brand) => brand.complaintTotal > 0);
  return (
    <section className="card">
      <h3>Complaint themes by brand</h3>
      <p className="muted">Each column shows how a brand's complaints split across themes. Darker means a bigger share. Brands with fewer than 3 complaints are not compared.</p>
      {!hasData ? (
        <p className="muted">No complaints sorted yet.</p>
      ) : (
        <div className="scroll">
          <table className="heat">
            <thead>
              <tr>
                <th />
                {brands.map((brand) => (
                  <th key={brand.id}>{brand.isClient ? "You" : brand.name}<br /><span className="muted">n={brand.complaintTotal}</span></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {themes.map((theme) => (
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
