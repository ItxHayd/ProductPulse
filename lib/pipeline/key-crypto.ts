import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

/**
 * BYO API-key encryption.
 *
 * The user's plaintext key never touches the database: /api/byo-key
 * encrypts it server-side (AES-256-GCM) and stores only the base64
 * `iv|tag|ciphertext` blob in app_settings.byo_key_encrypted. The
 * pipeline decrypts it just in time for the LLM calls (lib/pipeline/llm.ts).
 *
 * BYO_KEY_ENCRYPTION_KEY is a server-env secret; it is hashed with
 * SHA-256 so any 32+ character string can serve as the passphrase.
 */
function masterKey(): Buffer {
  const raw = process.env.BYO_KEY_ENCRYPTION_KEY;
  if (!raw || raw.length < 16) {
    throw new Error(
      "BYO_KEY_ENCRYPTION_KEY is not set (or too short). Add a secret of at least 16 characters to your environment (see .env.example) and redeploy."
    );
  }
  return createHash("sha256").update(raw).digest();
}

/** Encrypt a plaintext API key → base64("iv|tag|ciphertext"). */
export function encryptKey(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", masterKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, Buffer.from("|"), tag, Buffer.from("|"), ciphertext]).toString("base64");
}

/** Decrypt an encryptKey() blob back to the plaintext key. */
export function decryptKey(blob: string): string {
  const buf = Buffer.from(blob, "base64");
  const i1 = buf.indexOf(0x7c, 12); // '|' after the 12-byte iv
  const i2 = buf.indexOf(0x7c, i1 + 1); // '|' after the 16-byte tag
  if (i1 < 0 || i2 < 0 || buf.length < 3 + i2 + 1) {
    throw new Error("stored BYO key is malformed — re-save your key in Settings");
  }
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(13, 29);
  const ciphertext = buf.subarray(i2 + 1);
  const decipher = createDecipheriv("aes-256-gcm", masterKey(), iv, tag);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

/** The provider a user has a BYO key for, or null when they use the app tier. */
export type ByoProvider = "openai" | "anthropic" | "gemini";
