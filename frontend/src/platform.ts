import type { CSSProperties } from "react";
import type { IconName } from "./Icon";

interface PlatformInfo {
  name: string;
  icon: IconName;
  color: string;
  views?: "unavailable" | "video";
}

const PLATFORMS = new Map<string, PlatformInfo>([
  ["reddit", { name: "Reddit", icon: "reddit", color: "var(--source-reddit)", views: "unavailable" }],
  ["youtube", { name: "YouTube", icon: "youtube", color: "var(--source-youtube)", views: "video" }],
  ["instagram", { name: "Instagram", icon: "instagram", color: "var(--source-instagram)" }],
  ["threads", { name: "Threads", icon: "threads", color: "var(--source-threads)" }],
  ["x", { name: "X (Twitter)", icon: "x", color: "var(--source-x)" }],
]);

export function platformId(platform: string): string {
  const id = platform.trim().toLowerCase();
  return id === "twitter" || id === "x (twitter)" ? "x" : id;
}

export function platformInfo(platform: string): PlatformInfo {
  const name = platform.trim();
  return PLATFORMS.get(platformId(platform)) ?? {
    name: name ? name[0].toUpperCase() + name.slice(1) : "Unknown platform",
    icon: "sources",
    color: "var(--source-other)",
  };
}

export const platformLabel = (platform: string) => platformInfo(platform).name;

export const platformStyle = (platform: string) => ({
  "--source-color": platformInfo(platform).color,
}) as CSSProperties;
