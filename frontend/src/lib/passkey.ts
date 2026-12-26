import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { Address, scValToNative, xdr } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE } from "@/config";
import deployment from "@/data/deployment.json";
import type { UserProfile } from "@/lib/auth";
import type { PasskeyBackup } from "@/lib/backup";
import { http } from "@/lib/http";

export type PasskeyInfo = { credentialId: string; publicKey: string; backup: PasskeyBackup };
/** What the person clicked. Undefined arguments are not compared. */
export type ExpectedCall = { contract: string; fn: string; args: (string | number | bigint | undefined)[]; deposit?: bigint };

type Options = { nonce: string; rpId: string; rpName: string };

// OpenZeppelin's passkey checker on testnet, and the rules every new wallet starts with.
const VERIFIER = "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F";
const SIGNATURE_LEDGERS = 60; // about five minutes

export const passkeysWork = () => browserSupportsWebAuthn();

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromBase64Url = (text: string) =>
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

export async function passkeySignUp(displayName: string, role: "client" | "freelancer"): Promise<{ user: UserProfile }> {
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
        timeout: 120_000,
      },
    }),
  );
  return http("/api/auth/passkey/register", "POST", { nonce, displayName, role, response });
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
    args: call.args.map((a) => scValToNative(a) as unknown),
  };
}

// Read from the bytes about to be signed, so our own API cannot swap the payment.
function assertExpected(entry: xdr.SorobanAuthorizationEntry, expected: ExpectedCall, me: string): number {
  const root = entry.rootInvocation;
  const call = readCall(root);
  if (call.contract !== expected.contract || call.fn !== expected.fn) throw refuse();
  if (expected.args.some((want, i) => want !== undefined && String(call.args[i]) !== String(want))) throw refuse();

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

/** Shows the device's fingerprint or face prompt and returns the signed permission. */
export async function approveWithPasskey(
  prepared: { auth: string; latestLedger: number },
  wallet: { address: string; passkey: PasskeyInfo },
  expected: ExpectedCall,
): Promise<string> {
  const entry = xdr.SorobanAuthorizationEntry.fromXdr(prepared.auth, "base64");
  const steps = assertExpected(entry, expected, wallet.address);
  const { signAuthEntryWithSigners } = await import("smart-account-kit");
  const { credentialId, publicKey } = wallet.passkey;
  const keyData = new Uint8Array([...fromBase64Url(publicKey), ...fromBase64Url(credentialId)]);

  return signAuthEntryWithSigners(
    prepared.auth,
    [
      {
        signer: { tag: "External", values: [VERIFIER, keyData as never] },
        async signAuthDigest(digest) {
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
          ]).toXdr() as never;
        },
      },
    ],
    {
      networkPassphrase: NETWORK_PASSPHRASE,
      authDigestScheme: "preimage-v1",
      // One rule per step: funding is two, the call and the deposit inside it.
      contextRuleIds: Array(steps).fill(0),
      expiration: prepared.latestLedger + SIGNATURE_LEDGERS,
    },
  );
}
