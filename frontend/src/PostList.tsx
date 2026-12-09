import type { Post } from "./api";
import { platformLabel } from "./platform";

const isWebLink = (url: string) => url.startsWith("https://");

function PostItem({ post }: { post: Post }) {
  return (
    <li>
      <p className="muted">
        {post.sentiment && <span className={`tag ${post.sentiment}`}>{post.sentiment}</span>}
        {platformLabel(post.platform)}
        {post.community && ` · r/${post.community}`} · {Date.parse(post.postedAt) === 0 ? "date unknown" : new Date(post.postedAt).toLocaleDateString()}
      </p>
      {isWebLink(post.url) ? (
        <a href={post.url} target="_blank" rel="noreferrer">
          {post.title || "(no title)"}
        </a>
      ) : (
        <span>{post.title}</span>
      )}
      {post.text && <p className="excerpt">{post.text}</p>}
      <p className="muted">
        {post.likes.toLocaleString()} likes · {post.comments.toLocaleString()} comments
        {post.views > 0 && ` · ${post.views.toLocaleString()} views`}
      </p>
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
