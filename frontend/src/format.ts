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

export function feedbackExcerpt(text: string): string {
  return text
    .replace(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi, "[email removed]")
    .replace(/(?<!\w)(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,3}\d{3,4}(?!\w)/g, (match) => {
      return match.replace(/\D/g, "").length >= 10 ? "[phone removed]" : match;
    })
    .replace(/\b(patient\s*(?:id|no\.?|number)|medical record\s*(?:id|no\.?|number)|(?:MRN|UHID))\s*[:#-]?\s*(?=[\w-]*\d)[\w-]+\b/gi, "$1 [removed]");
}
