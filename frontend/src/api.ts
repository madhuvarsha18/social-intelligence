export interface Brand {
  _id: string;
  name: string;
  searchQuery: string;
}

export interface PlatformSummary {
  platform: string;
  posts: number;
  likes?: number;
  comments?: number;
  views?: number;
}

export type SentimentLabel = "positive" | "neutral" | "negative";
export type SentimentCounts = Record<SentimentLabel, number>;

export interface Post {
  _id: string;
  platform: string;
  url: string;
  title: string;
  text: string;
  community: string;
  likes: number;
  comments: number;
  views: number;
  postedAt: string;
  sentiment?: SentimentLabel;
  reportedMetrics?: ("likes" | "comments" | "views")[];
  relevance?: { matchedHospitalUnitId?: string };
  hospitalUnit?: string;
}

export interface Quote {
  platform: string;
  text: string;
  url: string;
  likes: number;
  kind: "post" | "comment";
}

export interface Sentiment {
  total: SentimentCounts;
  byPlatform: ({ platform: string } & SentimentCounts)[];
  positiveExamples: Quote[];
  negativeExamples: Quote[];
}

export interface ComplaintTheme {
  id: string;
  label: string;
  count: number;
  share: number;
  examples: (Quote & { postedAt: string })[];
}

export interface Complaints {
  total: number;
  categories: ComplaintTheme[];
}

export interface Ranked {
  label: string;
  count: number;
}

export interface Timeline {
  months: { month: string; reddit: number; youtube: number; instagram: number; twitter: number }[];
  olderCount: number;
  undatedCount: number;
}

export interface NewsItem {
  title: string;
  url: string;
  publisher: string;
  snippet: string;
  publishedAt: string | null;
  category: string;
  categoryLabel: string;
}

export interface Trends {
  news: { items: NewsItem[]; categories: { id: string; label: string; count: number }[] };
  timeline: Timeline;
  terms: Ranked[];
  communities: Ranked[];
}

export interface ComparedBrand {
  id: string;
  name: string;
  isClient: boolean;
  posts: number | null;
  engagement: { likes?: number; comments?: number; views?: number };
  sentiment: SentimentCounts;
  complaints: Record<string, number>;
  labelled: number;
  eligibleItems: number;
  coverage: number | null;
  sentimentSufficient: boolean;
  complaintTotal: number;
  positiveShare: number | null;
  neutralShare: number | null;
  negativeShare: number | null;
  platforms: PlatformSummary[];
  timeline: { month: string; count: number }[];
  sentimentByPlatform: ({ platform: string } & SentimentCounts)[];
}

export type Verdict = "ahead" | "behind" | "level" | "unknown";

export interface GapRow {
  metric: string;
  unit: "%" | "x";
  you: number | null;
  peers: number | null;
  delta: number | null;
  verdict: Verdict;
  sample?: ComparisonSample;
  evidence?: ComparisonEvidence[];
}

export interface ComplaintGap {
  id: string;
  label: string;
  you: number;
  peers: number;
  delta: number;
  verdict: "worse" | "better" | "level";
  sample?: ComparisonSample;
  evidence?: ComparisonEvidence[];
}

type ComparisonSample = { you: number; peers: number; peerCount: number };
type ComparisonEvidence = { platform: string; url: string; text: string };

export interface TrackedHospital {
  id: string;
  analysisId?: string;
  name: string;
  location?: string;
  specialties: string[];
  overlap: string[];
  sources: string[];
  positioning?: string;
  reason?: string;
  status: "operational" | "unverified" | "closed" | "relocated" | "rebranded";
  stale: boolean;
  origin: "discovered" | "manual" | "legacy";
  discoveredAt: string;
  verifiedAt?: string;
  sampleAt?: string;
  availability: "no-sample" | "no-common-coverage" | "comparable";
  collection?: { platform: string; isSuccessful: boolean; relevancePending: boolean }[];
}

export interface Competitors {
  brands: ComparedBrand[];
  competitors: TrackedHospital[];
  themes: { id: string; label: string }[];
  gaps: { sentiment: GapRow[]; complaints: ComplaintGap[]; highlights: string[] };
  hasEnoughData: boolean;
  discovery?: { attemptedAt: string; verifiedAt?: string; status: "current" | "unavailable"; reason?: string; stale: boolean };
  methodology: {
    platforms: string[];
    startAt: string | null;
    endAt: string | null;
    basis: "common-platforms" | "unavailable";
    rules: { days: number; minLabelled: number; minComplaints: number; minCoverage: number };
    primarySampleAt?: string;
  };
}

export interface Analysis {
  brand: Brand;
  platforms: PlatformSummary[];
  recentPosts: Post[];
  insights: { sentiment: Sentiment; complaints: Complaints; trends: Trends; competitors: Competitors; topPosts: Post[] };
  sources?: CollectionSource[];
  openhandleMode?: OpenhandleMode;
  storedReviews?: { platform: "instagram" | "twitter"; pending: number; rejected: number }[];
  identity?: { name: string; market?: string; unitId?: string; verified: boolean; units: { id: string; name: string }[] };
  relevance?: { legacyPending: boolean; legacyCounts?: { posts: number; comments: number; news: number }; hasCollection: boolean };
  isSentimentComplete?: boolean;
  isNewsComplete?: boolean;
  isCompetitorsComplete?: boolean;
}

export type OpenhandleMode = "test" | "live" | "unconfigured" | "unknown";
export interface CollectionSource {
  platform: string;
  isSuccessful: boolean;
  added: number;
  fetched?: number;
  verified?: number;
  rejected?: number;
  pendingReview?: number;
  relevancePending?: boolean;
  unavailableReason?: string;
  providerMode?: OpenhandleMode;
}

export interface MentionReviewPage {
  items: { id: string; text: string; url: string; postedAt: string; reason: string }[];
  next?: string;
}

const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

async function request<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const headers = new Headers(init?.headers);

  const password = sessionStorage.getItem("dashboard_password");

  if (password) {
    headers.set("X-Dashboard-Password", password);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
  }).catch(() => {
    throw new Error(
      "Could not reach the backend. Check that it is running."
    );
  });

  const body = await response.json().catch(() => null);

  if (!response.ok || body === null) {
    throw new Error(
      body?.error ?? "The backend did not return a valid response."
    );
  }

  return body as T;
}
const jsonPost = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const fetchBrands = () => request<Brand[]>("/api/brands");

export function fetchMentionReview(brandId: string, platform: "instagram" | "twitter", status: "pending" | "rejected", before?: string) {
  const query = new URLSearchParams({ platform, status });
  if (before) query.set("before", before);
  return request<MentionReviewPage>(`/api/brands/${brandId}/mentions/review?${query}`);
}

export const fetchAnalysis = (brandId: string, signal?: AbortSignal) =>
  request<Analysis>(`/api/analyses/${brandId}`, { signal });

export const runAnalysis = (name: string, location: string) =>
  request<Analysis>("/api/analyses", jsonPost({ name, location: location || undefined }));

export const addCompetitor = (brandId: string, name: string, location: string) =>
  request<Analysis>(`/api/analyses/${brandId}/competitors`, jsonPost({ name, location: location || undefined }));

export const removeCompetitor = (brandId: string, competitorId: string) =>
  request<Analysis>(`/api/analyses/${brandId}/competitors/${competitorId}`, { method: "DELETE" });

export const refreshCompetitors = (brandId: string) =>
  request<Analysis>(`/api/analyses/${brandId}/competitors/refresh`, { method: "POST" });

export const collectCompetitor = (brandId: string, competitorId: string) =>
  request<Analysis>(`/api/analyses/${brandId}/competitors/${competitorId}/collect`, { method: "POST" });

export type SecretKeyName = "openrouter" | "openhandle" | "monid";
export interface KeyStatus { configured: boolean; source: "settings" | "environment" | null; hint: string | null }
export interface Settings { aiEnabled: boolean; keys: Record<SecretKeyName, KeyStatus> }
export interface SettingsUpdate { aiEnabled?: boolean; keys?: Partial<Record<SecretKeyName, string | null>> }

export const fetchSettings = () => request<Settings>("/api/settings");

export const saveSettings = (update: SettingsUpdate) =>
  request<Settings>("/api/settings", { ...jsonPost(update), method: "PUT" });
