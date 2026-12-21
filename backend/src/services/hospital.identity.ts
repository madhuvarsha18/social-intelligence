export type SourcePlatform = "reddit" | "youtube" | "instagram" | "twitter" | "news";

export interface HospitalUnit {
  id: string;
  name: string;
  aliases: string[];
  locations: string[];
  domains: string[];
  specialties?: string[];
  historical?: { names: string[]; currentSince: string };
}

export interface HospitalIdentity {
  id: string;
  name: string;
  aliases: string[];
  market?: string;
  specialties: string[];
  positioning?: string;
  domains: string[];
  accounts: Partial<Record<SourcePlatform, string[]>>;
  locations: string[];
  sources: string[];
  units: HospitalUnit[];
  ambiguous: string[];
  collisions: string[];
  unitId?: string;
  verified: boolean;
}

export const normalise = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export const contains = (normalised: string, phrase: string) =>
  Boolean(normalise(phrase)) && ` ${normalised} `.includes(` ${normalise(phrase)} `);
export const entityKey = (value: string) => normalise(value).replace(/\s+/g, "-");
export const hasAny = (text: string, values: string[]) => values.some((value) => contains(text, value));

const MGM: HospitalIdentity = {
  id: "mgm-healthcare-chennai",
  name: "MGM Healthcare",
  aliases: ["MGM Healthcare Chennai", "MGM Health Care"],
  market: "Chennai",
  locations: ["Chennai", "Tamil Nadu", "Aminjikarai", "Nelson Manickam Road", "Adyar"],
  specialties: ["Transplantation", "Cardiac care", "Oncology", "Gastroenterology", "Neurosciences", "Orthopaedics", "Renal care"],
  positioning: "Quaternary multispecialty hospital network",
  domains: ["mgmhealthcare.in", "mgmmalar.in", "mgmcancerinstitute.in"],
  accounts: {
    youtube: ["UC7Wpo9j1vqnQm43UcwTm-sw", "@mgmhealthcareindia"],
    instagram: ["@mgmhealthcareindia"],
    twitter: ["@MGMHealthcare"],
  },
  units: [
    { id: "aminjikarai", name: "MGM Healthcare Aminjikarai",
      aliases: ["MGM Healthcare Aminjikarai", "MGM Hospital Aminjikarai", "MGM Healthcare Nelson Manickam Road"],
      locations: ["Aminjikarai", "Nelson Manickam Road"], domains: ["mgmhealthcare.in"] },
    { id: "malar-adyar", name: "MGM Malar",
      aliases: ["MGM Malar", "MGM Malar Hospital", "MGM Malar Adyar"], locations: ["Adyar", "Gandhi Nagar"],
      domains: ["mgmmalar.in"],
      historical: { names: ["Fortis Malar", "Fortis Malar Hospital", "Malar Hospital"], currentSince: "2024-02-01" } },
    { id: "cancer-institute", name: "MGM Cancer Institute", aliases: ["MGM Cancer Institute"],
      locations: ["Aminjikarai", "Nelson Manickam Road", "Rajeswari Street"], domains: ["mgmcancerinstitute.in"],
      specialties: ["Oncology"] },
  ],
  sources: [
    "https://mgmhealthcare.in/", "https://mgmhealthcare.in/mgm-healthcare-completes-7-years-chennai/",
    "https://mgmmalar.in/contact/", "https://mgmcancerinstitute.in/visitors/",
    "https://www.fortishealthcare.com/drupal-data/2024-07/Fortis%20Malar%20Financials%202024.pdf#page=43",
  ],
  ambiguous: ["MGM", "MGM Hospital", "Malar", "Malar Hospital"],
  collisions: ["MGM Resorts", "MGM Grand", "Metro Goldwyn Mayer", "MGM Studios", "Amazon MGM Studios",
    "MGM Dizzee World", "MGM Dizzy World", "MGM Casino", "MGM Hotels", "MGM University",
    "MGM Medical College", "MGM Institute of Health Sciences", "MGM Hospital Warangal",
    "MGM Hospital Kamothe", "MGM Hospital Aurangabad", "MGM New Bombay Hospital"],
  verified: true,
};

export const HOSPITAL_IDENTITIES = [MGM];

export interface IdentityInput {
  name: string;
  searchQuery?: string;
  location?: string | null;
  hospitalIdentity?: HospitalIdentity | null;
}

export function resolveHospital(input: IdentityInput): HospitalIdentity {
  if (input.hospitalIdentity) return input.hospitalIdentity;
  const name = normalise(input.name);
  const query = normalise(input.searchQuery ?? "");
  const requestedLocation = input.location ? normalise(input.location) : undefined;
  for (const hospital of HOSPITAL_IDENTITIES) {
    if (requestedLocation && !hasAny(requestedLocation, hospital.locations)) continue;
    const currentUnit = hospital.units.find((unit) =>
      [unit.name, ...unit.aliases].some((alias) => normalise(alias) === name)
      || (hasAny(name, unit.aliases) && hasAny(name, unit.locations)));
    if (currentUnit) return { ...hospital, unitId: currentUnit.id };
    if ([hospital.name, ...hospital.aliases].some((alias) => normalise(alias) === name)
      || (name === "mgm hospital" && hasAny(query, ["Aminjikarai", "Nelson Manickam Road"]))) return hospital;
    const historicalUnit = hospital.units.find((unit) => unit.historical?.names.some((alias) => normalise(alias) === name));
    if (historicalUnit && hasAny(query, historicalUnit.locations)) return { ...hospital, unitId: historicalUnit.id };
  }
  const parsedLocation = input.searchQuery?.toLowerCase().startsWith(`${input.name.toLowerCase()} `)
    ? input.searchQuery.slice(input.name.length).trim() : undefined;
  const market = input.location || parsedLocation || undefined;
  return {
    id: entityKey([input.name, market].filter(Boolean).join(" ")), name: input.name, aliases: [],
    market, locations: market ? [market] : [], specialties: [], domains: [], accounts: {}, sources: [],
    units: [], ambiguous: [], collisions: [], verified: false,
  };
}

export function hospitalQueries(hospital: HospitalIdentity) {
  const unit = hospital.units.find(({ id }) => id === hospital.unitId);
  const label = unit?.name ?? hospital.name;
  const standalone = !normalise(label).includes(" ");
  const qualified = standalone && !/\bhospital\b/i.test(label) ? `${label} Hospital` : label;
  const location = unit?.locations[0] ?? hospital.market;
  const plain = location && !contains(normalise(qualified), location) ? `${qualified} ${location}` : qualified;
  const hashtag = !unit && hospital.accounts.instagram?.[0]
    ? hospital.accounts.instagram[0].replace(/^@/, "")
    : normalise(qualified).replace(/\s+/g, "");
  const names = !unit && hospital.id === MGM.id ? [plain, ...hospital.units.slice(1).map((entry) =>
    `${entry.name} ${entry.id === "malar-adyar" ? "Adyar" : hospital.market}`)] : [plain];
  return { reddit: names, youtube: names, twitter: [plain], instagram: [hashtag], news: names };
}

export function hostOf(value: string) {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url.hostname.toLowerCase().replace(/^www\./, "") : "";
  } catch { return ""; }
}
export const belongsTo = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

