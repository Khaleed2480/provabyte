import { createHash, createSign, generateKeyPairSync, randomBytes } from "node:crypto";
import { isoCBOR } from "@simplewebauthn/server/helpers";

const sha = (v: string | Uint8Array) => createHash("sha256").update(v).digest();
const b64 = (v: Uint8Array) => Buffer.from(v).toString("base64url");

// The two flags every passkey reports about its own backup.
const BACKUP = { synced: 0x18, not_synced: 0x08, device_only: 0 };

/** A passkey device in software: real P-256 keys and real signatures, no fingerprint. */
export function softPasskey(origin: string, rpId = new URL(origin).hostname) {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const jwk = publicKey.export({ format: "jwk" });
  const [x, y] = [Buffer.from(jwk.x!, "base64url"), Buffer.from(jwk.y!, "base64url")];
  const id = randomBytes(32);
  let counter = 0;
  let backup: keyof typeof BACKUP = "device_only";
  const count = () => {
    const out = Buffer.alloc(4);
    out.writeUInt32BE(counter++);
    return out;
  };
  const clientData = (type: string, challenge: string) =>
    Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));

  return {
    setBackup: (next: keyof typeof BACKUP) => void (backup = next),
    credentialId: b64(id),
    publicKey: b64(Buffer.concat([Buffer.from([4]), x, y])),
    create(challenge: string) {
      const coseKey = isoCBOR.encode(
        new Map<number, any>([[1, 2], [3, -7], [-1, 1], [-2, new Uint8Array(x)], [-3, new Uint8Array(y)]]) as any,
      );
      // Flags: user present, user verified, attested credential data included.
      const authData = Buffer.concat([sha(rpId), Buffer.from([0x45 | BACKUP[backup]]), count(), Buffer.alloc(16), Buffer.from([0, id.length]), id, coseKey]);
      const attestationObject = isoCBOR.encode(
        new Map<string, any>([["fmt", "none"], ["attStmt", new Map()], ["authData", new Uint8Array(authData)]]) as any,
      );
      return {
        id: b64(id), rawId: b64(id), type: "public-key" as const, clientExtensionResults: {},
        response: { clientDataJSON: b64(clientData("webauthn.create", challenge)), attestationObject: b64(attestationObject) },
      };
    },
    get(challenge: string) {
      const authenticatorData = Buffer.concat([sha(rpId), Buffer.from([0x05 | BACKUP[backup]]), count()]);
      const client = clientData("webauthn.get", challenge);
      const signature = createSign("sha256").update(Buffer.concat([authenticatorData, sha(client)])).sign(privateKey);
      return {
        id: b64(id), rawId: b64(id), type: "public-key" as const, clientExtensionResults: {},
        response: { clientDataJSON: b64(client), authenticatorData: b64(authenticatorData), signature: b64(signature) },
      };
    },
  };
}
