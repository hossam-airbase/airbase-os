import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export interface EncryptedSecretEnvelope {
  keyVersion: string;
  ivHex: string;
  authTagHex: string;
  ciphertextBase64: string;
}

/**
 * Reads the AES-256-GCM master encryption key from process.env['AIRBASE_VAULT_MASTER_KEY'].
 * Never silently generates an ephemeral key for database persistence (would lose data on restart).
 */
function resolveMasterKey(): Buffer | null {
  const raw = process.env["AIRBASE_VAULT_MASTER_KEY"]?.trim();
  if (!raw) return null;
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  const asBase64 = Buffer.from(raw, "base64");
  if (asBase64.length === 32) return asBase64;
  return createHash("sha256").update(raw, "utf8").digest();
}

export function isVaultPersistenceConfigured(): boolean {
  return resolveMasterKey() !== null;
}

export function encryptBrokerCredentials(payload: {
  apiKey: string;
  identifier: string;
  apiPassword: string;
}): EncryptedSecretEnvelope {
  const key = resolveMasterKey();
  if (!key) {
    throw new Error(
      "AIRBASE_VAULT_MASTER_KEY is not configured. Add it in Settings -> Secrets to persist encrypted broker credentials.",
    );
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const plaintext = JSON.stringify(payload);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    keyVersion: "v1",
    ivHex: iv.toString("hex"),
    authTagHex: authTag.toString("hex"),
    ciphertextBase64: encrypted.toString("base64"),
  };
}

export function decryptBrokerCredentials(envelope: EncryptedSecretEnvelope): {
  apiKey: string;
  identifier: string;
  apiPassword: string;
} {
  const key = resolveMasterKey();
  if (!key) {
    throw new Error("AIRBASE_VAULT_MASTER_KEY is missing; cannot decrypt stored broker credentials.");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(envelope.ivHex, "hex"),
  );
  decipher.setAuthTag(Buffer.from(envelope.authTagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertextBase64, "base64")),
    decipher.final(),
  ]).toString("utf8");
  const parsed = JSON.parse(decrypted) as {
    apiKey?: string;
    identifier?: string;
    apiPassword?: string;
  };
  if (!parsed.apiKey || !parsed.identifier || !parsed.apiPassword) {
    throw new Error("Decrypted broker credential payload is incomplete.");
  }
  return {
    apiKey: parsed.apiKey,
    identifier: parsed.identifier,
    apiPassword: parsed.apiPassword,
  };
}
