import { nativeToScVal, Address, xdr } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE } from "@/config";
import { api } from "@/lib/api";
import type { PasskeyBackup } from "@/lib/backup";
import { http } from "@/lib/http";
import {
  assertExpected, fromBase64Url, makePasskey, signDigest, SIGNATURE_LEDGERS, toBase64Url, VERIFIER, type ExpectedCall, type PasskeyInfo,
} from "@/lib/passkey";

export type Device = { credentialId: string; label: string; backup: PasskeyBackup; ruleId: number; addedAt: string; current: boolean };
export type NewKey = { credentialId: string; publicKey: string };
export type DeviceList = { devices: Device[]; asking: (NewKey & { label: string }) | null };
export type LinkState = { displayName: string; state: "open" | "asking" | "added"; existing: string[] };
type Prepared = { id: string; auth: string; latestLedger: number };
type Wallet = { address: string; passkey: PasskeyInfo };

export const listDevices = () => http<DeviceList>("/api/wallet/devices");
export const startLink = () => http<{ token: string; minutes: number }>("/api/wallet/devices/link", "POST", {});
export const cancelLink = () => http("/api/wallet/devices/link", "DELETE");
export const openLink = (token: string) => http<LinkState>("/api/device-link/open", "POST", { token });

const keyBytes = (key: NewKey) => new Uint8Array([...fromBase64Url(key.publicKey), ...fromBase64Url(key.credentialId)]);

/** The code both screens show. Each works it out from the key itself, so our server cannot fake a match. */
export async function codeOf(key: NewKey): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", keyBytes(key)));
  const hex = Array.from(digest.slice(0, 6), (n) => n.toString(16).padStart(2, "0")).join("").toUpperCase();
  return hex.match(/.{4}/g)!.join(" ");
}

/** Runs on the new device: makes its passkey and asks to join. Returns the key for the code on screen. */
export async function askToJoin(token: string, link: LinkState, label: string): Promise<NewKey> {
  const { nonce, response } = await makePasskey(link.displayName, link.existing);
  // The browser hands the key over wrapped for the web; the last 65 bytes are the point itself.
  const wrapped = response.response.publicKey;
  if (!wrapped) throw new Error("This browser is too old to add a device. Update it, or try another one.");
  await http("/api/device-link/ask", "POST", { token, nonce, label, response });
  return { credentialId: response.id, publicKey: toBase64Url(fromBase64Url(wrapped).slice(-65)) };
}

const externalSigner = (key: NewKey) =>
  xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("External"), new Address(VERIFIER).toScVal(), xdr.ScVal.scvBytes(keyBytes(key))]);

export const addCall = (wallet: string, key: NewKey): ExpectedCall => ({
  contract: wallet,
  fn: "add_context_rule",
  args: [
    xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Default")]),
    nativeToScVal("device"),
    xdr.ScVal.scvVoid(),
    xdr.ScVal.scvVec([externalSigner(key)]),
    xdr.ScVal.scvMap([]),
  ],
});
export const removeCall = (wallet: string, ruleId: number): ExpectedCall => ({
  contract: wallet, fn: "remove_context_rule", args: [xdr.ScVal.scvU32(ruleId)],
});

/** Signs a change to the wallet's own devices. Every argument must match what this screen showed. */
export async function approveDeviceChange(prepared: Prepared, { address, passkey }: Wallet, expected: ExpectedCall): Promise<string> {
  const entry = xdr.SorobanAuthorizationEntry.fromXdr(prepared.auth, "base64");
  if (assertExpected(entry, expected, address) !== 1) throw new Error("Unexpected request.");
  const { computeEntryAuthDigest } = await import("smart-account-kit");
  const expiration = prepared.latestLedger + SIGNATURE_LEDGERS;
  const { authDigest } = computeEntryAuthDigest(NETWORK_PASSPHRASE, prepared.auth, expiration, [passkey.ruleId], "preimage-v1");

  const field = (key: xdr.ScVal, val: xdr.ScVal) => new xdr.ScMapEntry({ key, val });
  const signature = xdr.ScVal.scvMap([
    field(xdr.ScVal.scvSymbol("context_rule_ids"), xdr.ScVal.scvVec([xdr.ScVal.scvU32(passkey.ruleId)])),
    field(
      xdr.ScVal.scvSymbol("signers"),
      xdr.ScVal.scvMap([field(externalSigner(passkey), xdr.ScVal.scvBytes(await signDigest(passkey.credentialId, authDigest)))]),
    ),
  ]);
  const sign = (c: xdr.SorobanAddressCredentials) =>
    new xdr.SorobanAddressCredentials({ address: c.address, nonce: c.nonce, signatureExpirationLedger: expiration, signature });
  const { credentials } = entry;
  const signed =
    credentials.type === "sorobanCredentialsAddressV2" ? xdr.SorobanCredentials.sorobanCredentialsAddressV2(sign(credentials.addressV2))
    : credentials.type === "sorobanCredentialsAddress" ? xdr.SorobanCredentials.sorobanCredentialsAddress(sign(credentials.address))
    : null;
  if (!signed) throw new Error("Unexpected request.");
  return new xdr.SorobanAuthorizationEntry({ credentials: signed, rootInvocation: entry.rootInvocation }).toXdr("base64");
}

async function change(path: "approve" | "remove", credentialId: string, wallet: Wallet, expected: ExpectedCall) {
  const prepared = await http<Prepared>(`/api/wallet/devices/${path}/prepare`, "POST", { credentialId });
  return api.submitSignature(prepared.id, await approveDeviceChange(prepared, wallet, expected));
}
export const addDevice = (wallet: Wallet, key: NewKey) => change("approve", key.credentialId, wallet, addCall(wallet.address, key));
export const removeDevice = (wallet: Wallet, device: Device) =>
  change("remove", device.credentialId, wallet, removeCall(wallet.address, device.ruleId));
