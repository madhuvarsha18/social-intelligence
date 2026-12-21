const paths = {
  activity: "M3 12h4l3-7 4 14 3-7h4",
  trend: "M3 4v16h18 M7 15l4-4 4 2 5-6 M16 7h4v4",
  heart: "M20 5a5 5 0 0 0-7 0l-1 1-1-1a5 5 0 0 0-7 7l8 8 8-8a5 5 0 0 0 0-7z",
  compare: "M4 20h16 M7 16v-5 M12 16V5 M17 16V8",
  chevron: "m9 6 6 6-6 6",
  menu: "M4 6h16 M4 12h16 M4 18h16",
  close: "m6 6 12 12 M18 6 6 18",
  logout: "M11 4H5v16h6 M9 12h12 M17 8l4 4-4 4",
  lock: "M6 10h12v10H6z M8 10V8a4 4 0 0 1 8 0v2",
  overview: "M3 3h7v9H3z M14 3h7v5h-7z M14 12h7v9h-7z M3 16h7v5H3z",
  bookmark: "M6 4h12v16l-6-4-6 4z",
  news: "M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5",
  sources: "m12 3 9 5-9 5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5",
  comments: "M4 5h16v11H9l-5 4z M8 9h8 M8 12h5",
  likes: "M7 10H4v10h3z M7 18l3 2h7a2 2 0 0 0 2-1.6l1.5-6.5a2 2 0 0 0-2-2.4H14l.6-3a2.1 2.1 0 0 0-2.1-2.5L7 10",
  views: "M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z",
  search: "M15.5 10a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0z M14 14l5 5",
  location: "M18 9c0 4.5-6 11-6 11S6 13.5 6 9a6 6 0 1 1 12 0z M14 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0z",
  reddit: "M5 13a7 5 0 1 0 14 0 7 5 0 1 0-14 0z M5.5 11.3a2 2 0 1 0-.8 3.4 M18.5 11.3a2 2 0 1 1 .8 3.4 M12 8l1.2-4 4.5 1 M21 5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z M9 13h.1 M15 13h.1 M9.5 15.5c1.5 1 3.5 1 5 0",
  youtube: "M6 5h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z M10 9l5 3-5 3z",
  instagram: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M17.5 6.5h.1",
  threads: "M19.5 8.5C19 4.8 16 3 12.4 3 7.4 3 4.5 6.8 4.5 12s2.9 9 7.6 9c3.5 0 6.4-2 6.4-5.3 0-2.8-2.4-4.6-5.7-4.6-2.4 0-4 1.2-4 2.9 0 1.5 1.2 2.5 2.9 2.5 2.3 0 3.6-1.9 3.6-4.6 0-2.7-1.1-4.2-3.2-4.2-1.2 0-2.2.6-2.7 1.3",
  x: "M4 4h4l12 16h-4z M19 4l-6 7 M4 20l6-7",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={paths[name]} />
    </svg>
  );
}
