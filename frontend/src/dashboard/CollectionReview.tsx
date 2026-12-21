import { useEffect, useState } from "react";
import { fetchMentionReview, type Analysis, type CollectionSource, type MentionReviewPage, type OpenhandleMode } from "../api";
import { feedbackExcerpt, isWebLink, publicationDate } from "../format";
import { PlatformLabel } from "../PlatformLabel";

const modeLabels: Record<OpenhandleMode, string> = {
  live: "Live key", test: "Test key · live collection disabled",
  unconfigured: "No key configured", unknown: "Key mode unverified",
};

function ReviewList({ brandId, platform, status }: {
  brandId: string;
  platform: "instagram" | "twitter";
  status: "pending" | "rejected";
}) {
  const [page, setPage] = useState<MentionReviewPage>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchMentionReview(brandId, platform, status).then(
      (result) => { if (active) setPage(result); },
      (cause: Error) => { if (active) setError(cause.message); },
    ).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [brandId, platform, status]);

  async function loadMore() {
    if (!page?.next || loading) return;
    setLoading(true);
    setError("");
    try {
      const result = await fetchMentionReview(brandId, platform, status, page.next);
      setPage({ items: [...page.items, ...result.items], next: result.next });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load review records.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading mentions…</p>}
      {page?.items.length === 0 && <p className="muted">No stored posts in this category.</p>}
      {!!page?.items.length && <ul className="voices">
        {page.items.map((item) => (
          <li key={item.id}>
            <p>{feedbackExcerpt(item.text) || "No post text available."}</p>
            <p className="muted">{item.reason} · {publicationDate(item.postedAt)}</p>
            {isWebLink(item.url) && <a href={item.url} target="_blank" rel="noreferrer">View source ↗</a>}
          </li>
        ))}
      </ul>}
      {page?.next && <button className="secondary" disabled={loading} type="button" onClick={() => void loadMore()}>Load more</button>}
    </>
  );
}

export function CollectionReview({ analysis }: { analysis: Analysis }) {
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<"instagram" | "twitter">("instagram");
  const [status, setStatus] = useState<"pending" | "rejected">("pending");
  const sources = new Map<string, CollectionSource>(analysis.sources?.map((source) => [source.platform, source]));
  const mode = analysis.openhandleMode;
  const totals = analysis.storedReviews?.find((row) => row.platform === platform);
  return (
    <section className="card collection-review" aria-label="Source collection and mention review">
      <div className="card-head">
        <h2>Source collection</h2>
        <span className="muted">Openhandle configuration · {mode ? modeLabels[mode] : "Unknown"}</span>
      </div>
      <div className="scroll" role="region" aria-label="Latest source collection counts" tabIndex={0}>
        <table>
          <thead><tr><th scope="col">Source</th><th scope="col">Last run</th><th scope="col">Fetched</th>
            <th scope="col">Verified</th><th scope="col">Rejected</th><th scope="col">Pending review</th><th scope="col">In analytics</th></tr></thead>
          <tbody>{["reddit", "youtube", "instagram", "twitter"].map((id) => {
            const source = sources.get(id);
            return <tr key={id}>
              <th scope="row"><PlatformLabel platform={id} /></th>
              <td>{source ? (source.isSuccessful ? "Collected" : "Unavailable") : "No saved run"}
                {source?.providerMode && <span className="table-note muted">{modeLabels[source.providerMode]}</span>}</td>
              <td>{source?.fetched ?? "—"}</td><td>{source?.verified ?? "—"}</td>
              <td>{source?.rejected ?? "—"}</td><td>{source?.pendingReview ?? "—"}</td>
              <td>{analysis.platforms.find((row) => row.platform === id)?.posts ?? 0}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      <p className="muted">The last-run counts cover unique posts after normalization and deduplication, except Fetched, which counts provider rows. In analytics counts all stored verified posts. A dash means the run did not record the count.</p>
      <details onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary>Review Instagram and X mentions</summary>
        {open && <>
          <p className="muted">Review stored excluded posts and their reasons. Opening a post leaves its relevance decision unchanged.</p>
          <div className="discussion-controls">
            <label>Platform <select value={platform} onChange={(event) => setPlatform(event.target.value === "twitter" ? "twitter" : "instagram")}>
              <option value="instagram">Instagram</option><option value="twitter">X (Twitter)</option>
            </select></label>
            <label>Decision <select value={status} onChange={(event) => setStatus(event.target.value === "rejected" ? "rejected" : "pending")}>
              <option value="pending">Pending review{analysis.storedReviews && ` (${totals?.pending ?? 0} stored)`}</option>
              <option value="rejected">Rejected{analysis.storedReviews && ` (${totals?.rejected ?? 0} stored)`}</option>
            </select></label>
          </div>
          <ReviewList key={`${platform}-${status}`} brandId={analysis.brand._id} platform={platform} status={status} />
        </>}
      </details>
    </section>
  );
}
