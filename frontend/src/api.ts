export interface Brand {
  _id: string;
  name: string;
  searchQuery: string;
}

export interface PlatformSummary {
  platform: string;
  posts: number;
  likes: number;
  comments: number;
  views: number;
}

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
}

export interface Ranked {
  label: string;
  count: number;
}

export interface Timeline {
  months: { month: string; reddit: number; youtube: number }[];
  olderCount: number;
  undatedCount: number;
}

export interface Analysis {
  brand: Brand;
  platforms: PlatformSummary[];
  recentPosts: Post[];
  insights: { timeline: Timeline; terms: Ranked[]; communities: Ranked[]; topPosts: Post[] };
  sources?: { platform: string; isSuccessful: boolean; added: number }[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    throw new Error(body?.error ?? "Could not reach the backend. Is it running?");
  }
  return body as T;
}

export const fetchBrands = () => request<Brand[]>("/api/brands");

export const fetchAnalysis = (brandId: string) => request<Analysis>(`/api/analyses/${brandId}`);

export const runAnalysis = (name: string, location: string) =>
  request<Analysis>("/api/analyses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, location: location || undefined }),
  });
