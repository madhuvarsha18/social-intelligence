const LABELS: Record<string, string> = { reddit: "Reddit", youtube: "YouTube" };

export const platformLabel = (platform: string) => LABELS[platform] ?? platform;
