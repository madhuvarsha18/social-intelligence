import { useState } from "react";
import type { Trends } from "../api";
import { isWebLink, publicationDate, publicationTime } from "../format";

export function NewsCard({ news }: { news: Trends["news"] }) {
  const [filter, setFilter] = useState("all");
  const selected = news.categories.some(({ id }) => id === filter) ? filter : "all";
  const items = news.items.filter((item) => selected === "all" || item.category === selected)
    .sort((a, b) => (publicationTime(b.publishedAt) ?? Number.MIN_SAFE_INTEGER) - (publicationTime(a.publishedAt) ?? Number.MIN_SAFE_INTEGER));
  return (
    <section className="card">
      <h3>News coverage</h3>
      {news.items.length === 0 ? (
        <p className="panel-empty">No saved news articles for this entity.</p>
      ) : (
        <>
          <p className="muted">Recent articles linked to the selected entity</p>
          <div className="chips" role="group" aria-label="Filter news by category">
            <button type="button" aria-pressed={selected === "all"} onClick={() => setFilter("all")}>All {news.items.length}</button>
            {news.categories.map((category) => (
              <button type="button" key={category.id} aria-pressed={selected === category.id} onClick={() => setFilter(category.id)}>
                {category.label} {category.count}
              </button>
            ))}
          </div>
          <ul className="news">
            {items.map((item) => (
              <li key={item.url}>
                <p className="news-meta muted">
                  <span className="tag outline">{item.categoryLabel}</span>
                  <span>{item.publisher}</span>
                  <span>{publicationDate(item.publishedAt)}</span>
                </p>
                <h4>{isWebLink(item.url) ? <a href={item.url} target="_blank" rel="noreferrer">{item.title} ↗</a> : item.title}</h4>
                {item.snippet && <p className="excerpt">{item.snippet}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
