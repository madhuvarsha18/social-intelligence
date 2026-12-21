import { env } from "../config/env";
import { logger } from "../config/logger";
import { deleteSetting, findAllSettings, upsertSetting } from "../repositories/setting.repository";
import { openSecret, sealSecret } from "../utils/secret-box";
import { configureLlm } from "./llm.instance";
import { monidClient } from "./monid.instance";
import { openhandleClient } from "./openhandle.client";

export const SECRET_KEYS = ["openrouter", "openhandle", "monid"] as const;
export type SecretKeyName = (typeof SECRET_KEYS)[number];

const AI_ENABLED_KEY = "aiEnabled";
const dbKey = (name: SecretKeyName) => `apiKey.${name}`;
const REFRESH_INTERVAL_MS = 10_000;

const ENV_FALLBACK: Record<SecretKeyName, string | undefined> = {
  openrouter: env.OPENROUTER_API_KEY,
  openhandle: env.OPENHANDLE_API_KEY,
  monid: env.MONID_API_KEY,
};

export interface KeyStatus {
  configured: boolean;
  source: "settings" | "environment" | null;
  hint: string | null;
}

export interface SettingsView {
  aiEnabled: boolean;
  keys: Record<SecretKeyName, KeyStatus>;
}

export interface SettingsUpdate {
  aiEnabled?: boolean;
  /** A string saves the key; null removes the saved key (falling back to the environment). */
  keys?: Partial<Record<SecretKeyName, string | null>>;
}

let current: SettingsView = emptyView();
let lastRefresh = 0;
let inFlight: Promise<void> | null = null;

function emptyView(): SettingsView {
  const none: KeyStatus = { configured: false, source: null, hint: null };
  return { aiEnabled: true, keys: { openrouter: { ...none }, openhandle: { ...none }, monid: { ...none } } };
}

function status(value: string | undefined, source: KeyStatus["source"]): KeyStatus {
  return value ? { configured: true, source, hint: value.length > 8 ? `…${value.slice(-4)}` : "saved" } : { configured: false, source: null, hint: null };
}

async function loadFromDatabase(): Promise<void> {
  const rows = await findAllSettings();
  const stored = new Map(rows.map((row) => [row.key, row.value]));
  const next = emptyView();
  next.aiEnabled = stored.get(AI_ENABLED_KEY) !== "false";
  const resolved: Record<SecretKeyName, string | undefined> = { openrouter: undefined, openhandle: undefined, monid: undefined };

  for (const name of SECRET_KEYS) {
    const saved = stored.has(dbKey(name)) ? openSecret(stored.get(dbKey(name))!) ?? undefined : undefined;
    resolved[name] = saved ?? ENV_FALLBACK[name];
    next.keys[name] = saved ? status(saved, "settings") : status(ENV_FALLBACK[name], "environment");
  }

  configureLlm(next.aiEnabled && resolved.openrouter ? { apiKey: resolved.openrouter, model: env.OPENROUTER_MODEL } : null);
  openhandleClient.setApiKey(resolved.openhandle);
  monidClient.setApiKey(resolved.monid ?? "");
  current = next;
  lastRefresh = Date.now();
}

/** Applies saved settings to the provider clients, at most every few seconds unless forced. */
export async function refreshSettings(force = false): Promise<void> {
  if (!force && Date.now() - lastRefresh < REFRESH_INTERVAL_MS) return;
  inFlight ??= loadFromDatabase().finally(() => { inFlight = null; });
  try {
    await inFlight;
  } catch (error) {
    logger.error({ err: error }, "could not load settings");
    if (force) throw error;
  }
}

export async function getSettings(): Promise<SettingsView> {
  await refreshSettings(true);
  return current;
}

export async function updateSettings(update: SettingsUpdate): Promise<SettingsView> {
  if (update.aiEnabled !== undefined) await upsertSetting(AI_ENABLED_KEY, String(update.aiEnabled));
  for (const name of SECRET_KEYS) {
    const value = update.keys?.[name];
    if (value === undefined) continue;
    if (value === null) await deleteSetting(dbKey(name));
    else await upsertSetting(dbKey(name), sealSecret(value));
  }
  logger.info({ aiEnabled: update.aiEnabled, keysChanged: Object.keys(update.keys ?? {}) }, "settings updated");
  return getSettings();
}
