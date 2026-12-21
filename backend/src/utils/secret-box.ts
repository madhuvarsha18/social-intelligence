import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { logger } from "../config/logger";

const PREFIX_ENCRYPTED = "enc:v1:";
const PREFIX_PLAIN = "plain:";

function encryptionKey(): Buffer | null {
  const secret = process.env.SETTINGS_ENCRYPTION_KEY || process.env.DASHBOARD_PASSWORD;
  return secret ? createHash("sha256").update(secret).digest() : null;
}

/** AES-256-GCM when SETTINGS_ENCRYPTION_KEY (or DASHBOARD_PASSWORD) is set; otherwise stored as-is. */
export function sealSecret(value: string): string {
  const key = encryptionKey();
  if (!key) {
    logger.warn("SETTINGS_ENCRYPTION_KEY is not set; API keys are stored unencrypted");
    return PREFIX_PLAIN + value;
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return PREFIX_ENCRYPTED + Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

/** Returns null when the value cannot be read (e.g. the encryption key changed). */
export function openSecret(stored: string): string | null {
  if (stored.startsWith(PREFIX_PLAIN)) return stored.slice(PREFIX_PLAIN.length);
  if (!stored.startsWith(PREFIX_ENCRYPTED)) return null;
  const key = encryptionKey();
  if (!key) return null;
  try {
    const raw = Buffer.from(stored.slice(PREFIX_ENCRYPTED.length), "base64");
    const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    logger.warn("a stored setting could not be decrypted");
    return null;
  }
}
