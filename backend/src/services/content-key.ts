import { hostOf } from "./hospital.identity";
import type { Platform } from "../models/SocialPost";

export function canonicalUrl(value: string): string {
  const host = hostOf(value);
  if (!host) return "";
  const url = new URL(value);
  url.protocol = "https:";
  url.hostname = host;
  if (url.port === "80" || url.port === "443") url.port = "";
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.*|fbclid|gclid|igsh|si|ref|ref_src)$/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  return url.toString();
}

export function postKey(platform: Platform, urlValue: string, externalId: string) {
  const url = canonicalUrl(urlValue);
  if (!url) return `id:${externalId}`;
  const parsed = new URL(url);
  const path = parsed.pathname;
  const host = parsed.hostname;
  let id: string | undefined;
  if (platform === "youtube") {
    id = host === "youtu.be" ? path.split("/")[1] : parsed.searchParams.get("v") ?? /^\/(?:shorts|live|embed)\/([^/]+)/.exec(path)?.[1];
  } else if (platform === "reddit") {
    id = /\/comments\/([a-z\d]+)/i.exec(path)?.[1] ?? (host === "redd.it" ? path.split("/")[1] : undefined);
  } else if (platform === "instagram") {
    id = /\/(?:p|reel|tv)\/([^/]+)/.exec(path)?.[1];
  } else {
    id = /\/status\/(\d+)/.exec(path)?.[1];
  }
  return id ? `id:${id}` : `url:${url}`;
}

export function deduplicate<T>(items: T[], key: (item: T) => string) {
  const seen = new Set<string>();
  return items.filter((item) => {
    const value = key(item);
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}

