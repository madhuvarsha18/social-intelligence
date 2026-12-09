export const COMPLAINT_IDS = [
  "service_support",
  "wait_time",
  "pricing_billing",
  "quality",
  "staff_behaviour",
  "facilities",
  "technical",
  "other",
  "unrelated",
] as const;
export type ComplaintCategory = (typeof COMPLAINT_IDS)[number];

export const COMPLAINT_LABELS: Record<ComplaintCategory, string> = {
  service_support: "Service & support",
  wait_time: "Delays & waiting",
  pricing_billing: "Pricing & billing",
  quality: "Quality & results",
  staff_behaviour: "Staff behaviour",
  facilities: "Facilities & hygiene",
  technical: "Technical problems",
  other: "Other",
  unrelated: "Not about the brand",
};
