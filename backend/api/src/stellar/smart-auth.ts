import type { xdr } from "@stellar/stellar-sdk";
import { badRequest } from "../errors.ts";

const refuse = (why: string) => badRequest(`Refused to send: ${why}.`, "SigningRefused");

export const isSmartWallet = (entry: xdr.SorobanAuthorizationEntry) =>
  entry.credentials.type === "sorobanCredentialsAddress" || entry.credentials.type === "sorobanCredentialsAddressV2";

export function credentialsOf(entry: xdr.SorobanAuthorizationEntry): xdr.SorobanAddressCredentials {
  if (entry.credentials.type === "sorobanCredentialsAddress") return entry.credentials.address;
  if (entry.credentials.type === "sorobanCredentialsAddressV2") return entry.credentials.addressV2;
  throw refuse("it is not signed by a passkey wallet");
}

/** We pay the fee, so only the exact permission we prepared may come back, now carrying a signature. */
export function assertSamePermission(offered: xdr.SorobanAuthorizationEntry, signed: xdr.SorobanAuthorizationEntry) {
  const [a, b] = [credentialsOf(offered), credentialsOf(signed)];
  if (offered.credentials.type !== signed.credentials.type) throw refuse("the permission changed");
  if (!a.address.equals(b.address) || a.nonce !== b.nonce) throw refuse("the permission changed");
  if (!offered.rootInvocation.equals(signed.rootInvocation)) throw refuse("the permission changed");
  if (b.signature.type !== "scvMap") throw refuse("it is not signed");
}
