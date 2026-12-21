import { useState } from "react";
import type { Post } from "../api";
import { publicationTime } from "../format";
import { Icon } from "../Icon";
import { platformId, platformLabel } from "../platform";
import { PostList } from "../PostList";

const latestTime = (post: Post) => publicationTime(post.postedAt) ?? Number.MIN_SAFE_INTEGER;
// Matches the API's ranking in rankByEngagement.
const engagement = (post: Post) => (post.likes ?? 0) + (post.comments ?? 0);

export function Discussions({ topPosts, recentPosts, recentPreview = false, onOpen }: {
  topPosts?: Post[];
  recentPosts?: Post[];
  recentPreview?: boolean;
  onOpen?: () => void;
}) {
  const [isLatest, setIsLatest] = useState(recentPreview);
  const [platform, setPlatform] = useState("");
  const available = [...new Map([...(topPosts ?? []), ...(recentPosts ?? [])].map((post) => [post._id, post])).values()];
  const platforms = [...new Set(available.map((post) => platformId(post.platform)))];
  const selected = platforms.includes(platform) ? platform : "";
  const posts = available.filter((post) => !selected || platformId(post.platform) === selected).sort(
    isLatest
      ? (a, b) => latestTime(b) - latestTime(a)
      : (a, b) => engagement(b) - engagement(a),
  ).slice(0, recentPreview ? 3 : 8);
  return (
    <section className="card discussion-feed" id="discussions" tabIndex={-1} aria-labelledby="discussion-heading">
      <div className="card-head">
        <h2 id="discussion-heading">{recentPreview ? "Recent discussions" : "Collected discussions"}</h2>
        <div className="discussion-controls">
          {available.length > 0 && (
          <>
            {!recentPreview && platforms.length > 1 && (
              <select aria-label="Discussion platform" value={selected} onChange={(event) => setPlatform(event.target.value)}>
                <option value="">All platforms</option>
                {platforms.map((id) => <option value={id} key={id}>{platformLabel(id)}</option>)}
              </select>
            )}
            <div className="toggle" role="group" aria-label="Discussion order">
              <button type="button" aria-pressed={!isLatest} onClick={() => setIsLatest(false)}>Most engaged</button>
              <button type="button" aria-pressed={isLatest} onClick={() => setIsLatest(true)}>Latest</button>
            </div>
          </>
          )}
          {onOpen && <button type="button" className="text-button" onClick={onOpen}>View discussions <Icon name="chevron" /></button>}
        </div>
      </div>
      {posts.length ? <PostList posts={posts} /> : (
        <div className="discussion-empty">
          <span className="empty-icon"><Icon name="comments" /></span>
          <p>{topPosts || recentPosts ? "No discussions to display." : "Collected discussions will appear here."}</p>
        </div>
      )}
    </section>
  );
}
