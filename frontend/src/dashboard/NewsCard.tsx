import { useState } from "react";
import type { Trends } from "../api";
import { isWebLink, publicationDate, publicationTime } from "../format";
import { Icon } from "../Icon";

export function NewsCard({ news, incomplete = false, preview = false, onOpen }: {
  news: Trends["news"];
  incomplete?: boolean;
  preview?: boolean;
  onOpen?: () => void;
}) {
  const [filter, setFilter] = useState("all");
  const selected = news.categories.some(({ id }) => id === filter) ? filter : "all";
  const items = news.items.filter((item) => selected === "all" || item.category === selected)
    .sort((a, b) => (publicationTime(b.publishedAt) ?? Number.MIN_SAFE_INTEGER) - (publicationTime(a.publishedAt) ?? Number.MIN_SAFE_INTEGER));
  return (
    <section className="card">
      <div className="card-head">
        <h2>{preview ? "Latest media coverage" : "News coverage"}</h2>
        {onOpen && <button type="button" className="text-button" onClick={onOpen}>View coverage <Icon name="chevron" /></button>}
      </div>
      {news.items.length === 0 ? (
        <p className="panel-empty">{incomplete ? "News refresh unavailable. No stored articles to display." : "No saved news articles for this organisation."}</p>
      ) : (
        <>
          {!preview && <p className="muted">Published articles linked to the selected organisation</p>}
          {!preview && <div className="chips" role="group" aria-label="Filter news by category">
            <button type="button" aria-pressed={selected === "all"} onClick={() => setFilter("all")}>All {news.items.length}</button>
            {news.categories.map((category) => (
              <button type="button" key={category.id} aria-pressed={selected === category.id} onClick={() => setFilter(category.id)}>
                {category.label} {category.count}
              </button>
            ))}
          </div>}
          {items.length === 0 && <p className="panel-empty">No articles in this category.</p>}
          <ul className="news" data-preview={preview}>
            {(preview ? items.slice(0, 2) : items).map((item) => (
              <li key={item.url}>
                <p className="news-meta muted">
                  <span className="tag outline">{item.categoryLabel}</span>
                  <span>{item.publisher}</span>
                  {item.publishedAt && publicationTime(item.publishedAt) !== undefined
                    ? <time dateTime={item.publishedAt}>{publicationDate(item.publishedAt)}</time>
                    : <span>Date unknown</span>}
                </p>
                <h3>{isWebLink(item.url) ? <a href={item.url} target="_blank" rel="noreferrer">{item.title} <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span></a> : item.title}</h3>
                {item.snippet && <p className="excerpt">{item.snippet}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
