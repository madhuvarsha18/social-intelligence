import { ENGAGEMENT, engagementFor } from "./analysisData";
import type { Post } from "./api";
import { compactNumber, isWebLink, publicationDate, publicationTime } from "./format";
import { PlatformLabel } from "./PlatformLabel";
import { platformId } from "./platform";

function PostItem({ post }: { post: Post }) {
  const hasDate = publicationTime(post.postedAt) !== undefined;
  const text = post.text.trim();
  const firstLine = text.split("\n")[0];
  const previewTitle = firstLine.length > 100 ? `${firstLine.slice(0, 99)}…` : firstLine;
  const title = post.title.trim() || previewTitle || "Untitled discussion";
  const engagement = engagementFor(post);

  return (
    <li>
      <article className="post">
        <div>
          <div className="post-meta muted">
            <PlatformLabel platform={post.platform} badge />
            {post.sentiment && <span className="tag" data-sentiment={post.sentiment}>{post.sentiment}</span>}
            {post.community && <span>{platformId(post.platform) === "reddit" ? "r/" : ""}{post.community}</span>}
            {hasDate ? <time dateTime={post.postedAt}>{publicationDate(post.postedAt)}</time> : <span>Date unknown</span>}
          </div>
          <h4>
            {isWebLink(post.url) ? (
              <a href={post.url} target="_blank" rel="noreferrer">
                {title} <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : title}
          </h4>
          {text && text !== title && <p className="excerpt">{text}</p>}
        </div>
        {ENGAGEMENT.some(({ key }) => engagement[key] !== undefined) && (
          <dl className="post-metrics">
            {ENGAGEMENT.map(({ key, label }, index) => {
              const value = engagement[key];
              return value !== undefined && (
                <div key={key} style={{ gridColumn: index + 1 }}>
                  <dt className="muted">{label}</dt>
                  <dd className="numeric" title={value.toLocaleString()}>{compactNumber.format(value)}</dd>
                </div>
              );
            })}
          </dl>
        )}
      </article>
    </li>
  );
}

export function PostList({ posts }: { posts: Post[] }) {
  return (
    <ul className="posts">
      {posts.map((post) => (
        <PostItem key={post._id} post={post} />
      ))}
    </ul>
  );
}
