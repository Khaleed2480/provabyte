import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";

// AES-256-GCM, fresh IV each time. The owner id is bound in, so rows cannot be swapped.
export function encryptSecret(secret: string, ownerId: string, keyB64: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(keyB64, "base64"), iv);
  cipher.setAAD(Buffer.from(ownerId));
  const body = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), body].map((p) => (typeof p === "string" ? p : p.toString("base64"))).join(".");
}

export function decryptSecret(stored: string, ownerId: string, keyB64: string): string {
  const [version, iv, tag, body] = stored.split(".");
  if (version !== "v1" || !iv || !tag || !body) throw new Error("Unknown secret format");
  const decipher = createDecipheriv("aes-256-gcm", Buffer.from(keyB64, "base64"), Buffer.from(iv, "base64"));
  decipher.setAAD(Buffer.from(ownerId));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64")), decipher.final()]).toString("utf8");
}

// Library defaults are Argon2id with the OWASP recommended cost.
export const hashPassword = (password: string) => hash(password);

const decoy = hash("no such user");
// Always does one real verification, so timing does not reveal which emails exist.
export async function checkPassword(stored: string | null | undefined, password: string): Promise<boolean> {
  const ok = await verify(stored ?? (await decoy), password);
  return Boolean(stored) && ok;
}

export const newToken = () => randomBytes(32).toString("base64url");
export const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
