const LABELS: Record<string, string> = { reddit: "Reddit", youtube: "YouTube", instagram: "Instagram", twitter: "X" };

export const platformLabel = (platform: string) => LABELS[platform] ?? platform;
