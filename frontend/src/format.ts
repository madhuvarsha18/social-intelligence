export const compactNumber = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export const formatShare = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });

export function publicationTime(date?: string | null): number | undefined {
  const time = date ? Date.parse(date) : NaN;
  return Number.isFinite(time) && time !== 0 ? time : undefined;
}

export function publicationDate(date?: string | null): string {
  const time = publicationTime(date);
  return time === undefined ? "Date unknown" : dateFormat.format(time);
}

export const isWebLink = (url: string) => /^https?:\/\//i.test(url);
