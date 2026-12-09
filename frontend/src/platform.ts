import type { CSSProperties } from "react";
import type { IconName } from "./Icon";

interface PlatformInfo {
  name: string;
  icon: IconName;
  color: string;
  views?: "unavailable" | "video";
}

const PLATFORMS = new Map<string, PlatformInfo>([
  ["reddit", { name: "Reddit", icon: "reddit", color: "#FF4500", views: "unavailable" }],
  ["youtube", { name: "YouTube", icon: "youtube", color: "#FF0033", views: "video" }],
  ["instagram", { name: "Instagram", icon: "instagram", color: "#E1306C" }],
  ["threads", { name: "Threads", icon: "threads", color: "#E7E9EA" }],
  ["x", { name: "X (Twitter)", icon: "x", color: "#1D9BF0" }],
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
    color: "#A0AEC3",
  };
}

export const platformLabel = (platform: string) => platformInfo(platform).name;

export const platformStyle = (platform: string) => ({
  "--source-color": platformInfo(platform).color,
}) as CSSProperties;
