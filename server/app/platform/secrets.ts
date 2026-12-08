import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Seals secrets such as SMB passwords before they are stored. The key lives in the environment
 * (`AVVADO_SECRET_KEY`, 32 bytes as base64), never in the database, so a dump or backup of the
 * database does not reveal the passwords.
 */
const PREFIX = "enc:v1:";
const ALGORITHM = "aes-256-gcm";

export class MissingSecretKeyError extends Error {
  constructor() {
    super("SMB passwords cannot be stored: AVVADO_SECRET_KEY is not configured on the server.");
  }
}

const readKey = (raw = process.env.AVVADO_SECRET_KEY): Buffer | null => {
  const value = raw?.trim();
  if (!value) {
    return null;
  }
  const key = Buffer.from(value, "base64");
  if (key.length !== 32) {
    throw new Error("AVVADO_SECRET_KEY must be 32 bytes, encoded as base64 (openssl rand -base64 32).");
  }
  return key;
};

export const hasSecretKey = (raw?: string): boolean => readKey(raw) !== null;

export const isSealed = (value: string | undefined | null): boolean => Boolean(value?.startsWith(PREFIX));

export function seal(plain: string, rawKey?: string): string {
  const key = readKey(rawKey);
  if (!key) {
    throw new MissingSecretKeyError();
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${ciphertext.toString("base64")}`;
}

/** Opens a sealed value. A value from before sealing is returned as it is, so it keeps working until migrated. */
export function open(stored: string, rawKey?: string): string {
  if (!isSealed(stored)) {
    return stored;
  }
  const key = readKey(rawKey);
  if (!key) {
    throw new MissingSecretKeyError();
  }
  const [iv, tag, ciphertext] = stored.slice(PREFIX.length).split(":");
  if (!iv || !tag || ciphertext === undefined) {
    throw new Error("A stored secret is damaged.");
  }
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64")), decipher.final()]).toString("utf8");
}

/** Opens a stored secret, or gives `undefined` when none is stored. */
export const openOptional = (stored: string | undefined | null, rawKey?: string): string | undefined =>
  stored ? open(stored, rawKey) : undefined;

/**
 * Applies what a form sent for a secret field: missing keeps the stored value, "" removes it,
 * anything else is sealed. Returns the value to store (`undefined` = no secret).
 */
export function nextStoredSecret(
  sent: string | undefined,
  stored: string | undefined,
  rawKey?: string
): string | undefined {
  if (sent === undefined) {
    return stored;
  }
  if (sent === "") {
    return undefined;
  }
  return seal(sent, rawKey);
}

/** Replaces every occurrence of the secret in a message, e.g. one relayed from smbclient. */
export function redactSecret(message: string, secret: string | undefined): string {
  if (!secret) {
    return message;
  }
  return message.split(secret).join("***");
}
