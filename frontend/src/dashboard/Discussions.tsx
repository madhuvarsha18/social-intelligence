import { useState } from "react";
import type { Post } from "../api";
import { PostList } from "../PostList";

export function Discussions({ topPosts, recentPosts }: { topPosts: Post[]; recentPosts: Post[] }) {
  const [isLatest, setIsLatest] = useState(false);
  return (
    <section className="card">
      <div className="card-head">
        <h3>Discussions</h3>
        <div className="toggle">
          <button aria-pressed={!isLatest} onClick={() => setIsLatest(false)}>Most engaged</button>
          <button aria-pressed={isLatest} onClick={() => setIsLatest(true)}>Latest</button>
        </div>
      </div>
      <PostList posts={(isLatest ? recentPosts : topPosts).slice(0, 8)} />
    </section>
  );
}
