import { COMPLAINT_LABELS, type ComplaintCategory } from "../models/Complaint";

const EXAMPLES_PER_CATEGORY = 3;
const EXAMPLE_LENGTH = 240;

export interface ComplaintItem {
  category: ComplaintCategory;
  platform: string;
  kind: "post" | "comment";
  text: string;
  url: string;
  likes: number;
  postedAt: Date;
}

const shorten = (text: string) => (text.length > EXAMPLE_LENGTH ? `${text.slice(0, EXAMPLE_LENGTH)}…` : text);

/** Groups complaints by category, biggest first, leaving out items that are not about the brand. */
export function summariseComplaints(items: ComplaintItem[]) {
  const related = items.filter((item) => item.category !== "unrelated");
  const groups = new Map<ComplaintCategory, ComplaintItem[]>();
  for (const item of related) {
    groups.set(item.category, [...(groups.get(item.category) ?? []), item]);
  }
  const categories = [...groups]
    .map(([id, group]) => ({
      id,
      label: COMPLAINT_LABELS[id],
      count: group.length,
      share: Math.round((group.length / related.length) * 100),
      examples: [...group]
        .sort((a, b) => b.likes - a.likes)
        .slice(0, EXAMPLES_PER_CATEGORY)
        .map((item) => ({ ...item, text: shorten(item.text) })),
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  return { total: related.length, categories };
}
