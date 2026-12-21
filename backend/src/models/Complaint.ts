export const COMPLAINT_IDS = [
  "service_support",
  "wait_time",
  "pricing_billing",
  "quality",
  "staff_behaviour",
  "facilities",
  "technical",
  "appointments",
  "discharge",
  "other",
  "unrelated",
] as const;
export type ComplaintCategory = (typeof COMPLAINT_IDS)[number];

export const COMPLAINT_LABELS: Record<ComplaintCategory, string> = {
  service_support: "Patient support",
  wait_time: "Delays & waiting",
  pricing_billing: "Billing & insurance",
  quality: "Reported treatment experience",
  staff_behaviour: "Staff communication & conduct",
  facilities: "Facilities & hygiene",
  technical: "Digital access & technical issues",
  appointments: "Appointment availability",
  discharge: "Discharge experience",
  other: "Other",
  unrelated: "Not about the brand",
};
