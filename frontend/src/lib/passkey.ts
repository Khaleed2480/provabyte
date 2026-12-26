import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { Address, scValToNative, xdr } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE } from "@/config";
import deployment from "@/data/deployment.json";
import type { UserProfile } from "@/lib/auth";
import type { PasskeyBackup } from "@/lib/backup";
import { http } from "@/lib/http";

/** ruleId is this device's own entry in the wallet contract. devices counts every device on the account. */
export type PasskeyInfo = { credentialId: string; publicKey: string; backup: PasskeyBackup; ruleId: number; devices: number };
/** What the person clicked. Undefined arguments are not compared; contract values must match byte for byte. */
export type ExpectedCall = { contract: string; fn: string; args: (string | number | bigint | xdr.ScVal | undefined)[]; deposit?: bigint };

type Options = { nonce: string; rpId: string; rpName: string };

// OpenZeppelin's passkey checker on testnet, and the rules every new wallet starts with.
export const VERIFIER = "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F";
export const SIGNATURE_LEDGERS = 60; // about five minutes

export const passkeysWork = () => browserSupportsWebAuthn();

export const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const fromBase64Url = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

// The browser hides why a prompt closed, so the message covers both cases.
async function ceremony<T>(job: () => Promise<T>): Promise<T> {
  try {
    return await job();
  } catch (e) {
    const name = e instanceof Error ? e.name : "";
    if (name === "NotAllowedError" || name === "AbortError") throw new Error("The passkey prompt was closed, so nothing happened. Try again when you are ready.");
    if (name === "InvalidStateError") throw new Error("This device already has a passkey for Provabyte. Sign in instead.");
    throw new Error("This device could not use a passkey here. Try another browser, or use your email.");
  }
}

/** Hashing the number first means a sign-in prompt can never double as a payment approval. */
async function begin(kind: "register" | "login"): Promise<Options & { challenge: string }> {
  const options = await http<Options>("/api/auth/passkey/options", "POST", { kind });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`Provabyte sign in:${options.nonce}`));
  return { ...options, challenge: toBase64Url(new Uint8Array(digest)) };
}

/** A first guess at what to call this device. People can change it. */
export function deviceName(): string {
  const agent = navigator.userAgent;
  const names: [RegExp, string][] = [
    [/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android phone"], [/CrOS/, "Chromebook"],
    [/Macintosh/, "Mac"], [/Windows/, "Windows computer"], [/Linux/, "Linux computer"],
  ];
  return names.find(([pattern]) => pattern.test(agent))?.[1] ?? "My device";
}

/** Asks this device for a new passkey. Devices that already hold one of `existing` refuse. */
export async function makePasskey(displayName: string, existing: string[] = []) {
  const { nonce, rpId, rpName, challenge } = await begin("register");
  const response = await ceremony(() =>
    startRegistration({
      optionsJSON: {
        challenge,
        rp: { id: rpId, name: rpName },
        user: { id: toBase64Url(crypto.getRandomValues(new Uint8Array(32))), name: displayName, displayName },
        pubKeyCredParams: [{ alg: -7, type: "public-key" }],
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
        attestation: "none",
        excludeCredentials: existing.map((id) => ({ id, type: "public-key" as const })),
        timeout: 120_000,
      },
    }),
  );
  return { nonce, response };
}

export async function passkeySignUp(displayName: string, role: "client" | "freelancer"): Promise<{ user: UserProfile }> {
  const made = await makePasskey(displayName);
  return http("/api/auth/passkey/register", "POST", { ...made, displayName, role, device: deviceName() });
}

export async function passkeySignIn(): Promise<{ user: UserProfile }> {
  const { nonce, rpId, challenge } = await begin("login");
  const response = await ceremony(() => startAuthentication({ optionsJSON: { challenge, rpId, userVerification: "required", timeout: 120_000 } }));
  return http("/api/auth/passkey/login", "POST", { nonce, response });
}

const refuse = () => new Error("The request did not match what you clicked, so nothing was signed.");

function readCall(invocation: xdr.SorobanAuthorizedInvocation) {
  if (invocation.function.type !== "sorobanAuthorizedFunctionTypeContractFn") throw refuse();
  const call = invocation.function.contractFn;
  return {
    contract: Address.fromScAddress(call.contractAddress).toString(),
    fn: call.functionName.toString(),
    raw: call.args,
    args: call.args.map((a) => scValToNative(a) as unknown),
  };
}

// Read from the bytes about to be signed, so our own API cannot swap the payment.
export function assertExpected(entry: xdr.SorobanAuthorizationEntry, expected: ExpectedCall, me: string): number {
  const root = entry.rootInvocation;
  const call = readCall(root);
  if (call.contract !== expected.contract || call.fn !== expected.fn) throw refuse();
  const matches = (want: ExpectedCall["args"][number], i: number) =>
    want === undefined || (typeof want === "object" ? call.raw[i]?.toXdr("base64") === want.toXdr("base64") : String(call.args[i]) === String(want));
  if (!expected.args.every(matches)) throw refuse();

  // Only funding moves money inside the call, and only from this wallet into the escrow.
  const inner = root.subInvocations;
  if (inner.length === 0) return 1;
  const deposit = readCall(inner[0]);
  const safe =
    call.fn === "fund" && inner.length === 1 && inner[0].subInvocations.length === 0 &&
    deposit.contract === deployment.usdc.contract && deposit.fn === "transfer" &&
    deposit.args[0] === me && deposit.args[1] === deployment.escrow &&
    deposit.args[2] === expected.deposit;
  if (!safe) throw refuse();
  return 2;
}

// The wallet contract wants r and s as 64 plain bytes, with the smaller of the two valid s values.
function compact(der: Uint8Array): Uint8Array {
  const rEnd = 4 + der[3];
  const big = (b: Uint8Array) => BigInt(`0x${Array.from(b, (n) => n.toString(16).padStart(2, "0")).join("")}`);
  const order = BigInt("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551");
  const r = big(der.slice(4, rEnd));
  const s = big(der.slice(rEnd + 2));
  const text = [r, s > order / BigInt(2) ? order - s : s].map((n) => n.toString(16).padStart(64, "0")).join("");
  return Uint8Array.from(text.match(/../g)!, (h) => parseInt(h, 16));
}

/** Shows the device's fingerprint or face prompt and returns the answer the way the wallet contract reads it. */
export async function signDigest(credentialId: string, digest: Uint8Array): Promise<Uint8Array> {
  const { response } = await ceremony(() =>
    startAuthentication({
      optionsJSON: {
        challenge: toBase64Url(new Uint8Array(digest)),
        userVerification: "required",
        timeout: 120_000,
        allowCredentials: [{ id: credentialId, type: "public-key" }],
      },
    }),
  );
  const field = (name: string, bytes: Uint8Array) =>
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(name), val: xdr.ScVal.scvBytes(bytes) });
  return xdr.ScVal.scvMap([
    field("authenticator_data", fromBase64Url(response.authenticatorData)),
    field("client_data", fromBase64Url(response.clientDataJSON)),
    field("signature", compact(fromBase64Url(response.signature))),
  ]).toXdr();
}

/** Signs a payment or an escrow action. The library behind it refuses anything that would change the wallet itself. */
export async function approveWithPasskey(
  prepared: { auth: string; latestLedger: number },
  wallet: { address: string; passkey: PasskeyInfo },
  expected: ExpectedCall,
): Promise<string> {
  const entry = xdr.SorobanAuthorizationEntry.fromXdr(prepared.auth, "base64");
  const steps = assertExpected(entry, expected, wallet.address);
  const { signAuthEntryWithSigners } = await import("smart-account-kit");
  const { credentialId, publicKey, ruleId } = wallet.passkey;
  const keyData = new Uint8Array([...fromBase64Url(publicKey), ...fromBase64Url(credentialId)]);

  return signAuthEntryWithSigners(
    prepared.auth,
    [
      {
        signer: { tag: "External", values: [VERIFIER, keyData as never] },
        signAuthDigest: async (digest) => (await signDigest(credentialId, digest)) as never,
      },
    ],
    {
      networkPassphrase: NETWORK_PASSPHRASE,
      authDigestScheme: "preimage-v1",
      // One rule per step: funding is two, the call and the deposit inside it.
      contextRuleIds: Array(steps).fill(ruleId),
      expiration: prepared.latestLedger + SIGNATURE_LEDGERS,
    },
  );
}
