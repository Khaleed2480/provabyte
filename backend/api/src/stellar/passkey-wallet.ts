import { Address, Operation, StrKey, hash, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { Networks } from "@stellar/stellar-sdk";

// OpenZeppelin smart account v0.8.0 and its passkey verifier, as published for testnet in
// github.com/stellar/smart-account-kit (docs/deployments-stellar-accounts-0.8-2026-10-25.md).
export const ACCOUNT_WASM = "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1";
export const PASSKEY_VERIFIER = "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F";

const bytesOf = (base64url: string) => Buffer.from(base64url, "base64url");
const saltOf = (credentialId: string) => Buffer.from(hash(bytesOf(credentialId)));

/** The address follows from the passkey and the deployer, so it is known before anything is deployed. */
export function passkeyWalletAddress(credentialId: string, deployer: string): string {
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(Buffer.from(Networks.TESTNET)),
      contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
        new xdr.ContractIdPreimageFromAddress({
          address: new Address(deployer).toScAddress(),
          salt: saltOf(credentialId),
        }),
      ),
    }),
  );
  return StrKey.encodeContract(hash(preimage.toXdr()));
}

const signerOf = (credentialId: string, publicKey: string) =>
  xdr.ScVal.scvVec([
    xdr.ScVal.scvSymbol("External"),
    new Address(PASSKEY_VERIFIER).toScVal(),
    nativeToScVal(Buffer.concat([bytesOf(publicKey), bytesOf(credentialId)])),
  ]);

/**
 * Arguments of add_context_rule. Each device gets a rule of its own, because two signers inside one
 * rule would both have to approve every payment.
 */
export const newDeviceRule = (credentialId: string, publicKey: string): xdr.ScVal[] => [
  xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Default")]),
  nativeToScVal("device"),
  xdr.ScVal.scvVoid(),
  xdr.ScVal.scvVec([signerOf(credentialId, publicKey)]),
  xdr.ScVal.scvMap([]),
];

/** Deploys a wallet whose only signer is this passkey. Nobody else is added, and we keep no way in. */
export function deployPasskeyWallet(credentialId: string, publicKey: string, deployer: string): xdr.Operation {
  return Operation.createCustomContract({
    address: new Address(deployer),
    wasmHash: Buffer.from(ACCOUNT_WASM, "hex"),
    salt: saltOf(credentialId),
    constructorArgs: [xdr.ScVal.scvVec([signerOf(credentialId, publicKey)]), xdr.ScVal.scvMap([])],
  });
}
