import { useState } from "react";
import type { Trends } from "../api";

export function NewsCard({ news }: { news: Trends["news"] }) {
  const [filter, setFilter] = useState("all");
  const items = filter === "all" ? news.items : news.items.filter((item) => item.category === filter);
  return (
    <section className="card">
      <h3>News &amp; launches</h3>
      {news.items.length === 0 ? (
        <p className="muted">No recent news found. Press Analyse to search.</p>
      ) : (
        <>
          <p className="muted">From the last 90 days, tagged by AI. Similar stories from different outlets may repeat.</p>
          <div className="chips" role="group" aria-label="Filter news by category">
            <button aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All {news.items.length}</button>
            {news.categories.map((category) => (
              <button key={category.id} aria-pressed={filter === category.id} onClick={() => setFilter(category.id)}>
                {category.label} {category.count}
              </button>
            ))}
          </div>
          <ul className="news">
            {items.map((item) => (
              <li key={item.url}>
                <p className="muted">
                  <span className="tag outline">{item.categoryLabel}</span>
                  {item.publisher}
                  {item.publishedAt && ` · ${new Date(item.publishedAt).toLocaleDateString()}`}
                </p>
                <a href={item.url} target="_blank" rel="noreferrer">{item.title}</a>
                {item.snippet && <p className="excerpt">{item.snippet}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
