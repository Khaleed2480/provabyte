import { Address, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { beforeEach, describe, expect, test, vi } from "vitest";
import deployment from "@/data/deployment.json";
import { addCall, approveDeviceChange, codeOf, removeCall } from "@/lib/devices";
import { approveWithPasskey, type ExpectedCall } from "@/lib/passkey";

// A dishonest API must never get an approval, so the fingerprint prompt itself must not open.
const prompt = vi.hoisted(() => vi.fn());
vi.mock("@simplewebauthn/browser", () => ({ startAuthentication: prompt, startRegistration: prompt, browserSupportsWebAuthn: () => true }));

const ME = "CB5E5UGWJFEVN2QE4ZFFJMLMJAQDZXEBZJ7HC2NPGA47IGPRLVRY5VJ7";
const THIEF = "CCKHYFQ2QMCNKA2NT2GAZS25QRNN3KOLFAWLQ74OGK6BQWT3DRAHK54C";
const USDC = deployment.usdc.contract;
const ESCROW = deployment.escrow;

const address = (a: string) => nativeToScVal(a, { type: "address" });
const i128 = (n: number) => nativeToScVal(BigInt(n), { type: "i128" });
const u32 = (n: number) => nativeToScVal(n, { type: "u32" });

function call(contract: string, fn: string, args: xdr.ScVal[], inside: xdr.SorobanAuthorizedInvocation[] = []) {
  const contractFn = new xdr.InvokeContractArgs({ contractAddress: new Address(contract).toScAddress(), functionName: fn, args });
  return new xdr.SorobanAuthorizedInvocation({
    function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(contractFn),
    subInvocations: inside,
  });
}
const transfer = (to: string, amount: number, from = ME) => call(USDC, "transfer", [address(from), address(to), i128(amount)]);

const permission = (invocation: xdr.SorobanAuthorizedInvocation) => {
  const credentials = xdr.SorobanCredentials.sorobanCredentialsAddress(
    new xdr.SorobanAddressCredentials({
      address: new Address(ME).toScAddress(),
      nonce: BigInt(1),
      signatureExpirationLedger: 0,
      signature: xdr.ScVal.scvVoid(),
    }),
  );
  return new xdr.SorobanAuthorizationEntry({ rootInvocation: invocation, credentials }).toXdr("base64");
};
const WALLET = { address: ME, passkey: { credentialId: "AAAA", publicKey: "BBBB", backup: null, ruleId: 0, devices: 1 } };
const ask = (invocation: xdr.SorobanAuthorizedInvocation, expected: ExpectedCall) =>
  approveWithPasskey({ auth: permission(invocation), latestLedger: 100 }, WALLET, expected);
const askDevice = (invocation: xdr.SorobanAuthorizedInvocation, expected: ExpectedCall) =>
  approveDeviceChange({ id: "", auth: permission(invocation), latestLedger: 100 }, WALLET, expected);

const PAY: ExpectedCall = { contract: USDC, fn: "transfer", args: [ME, THIEF, BigInt(50)] };
const FUND: ExpectedCall = { contract: ESCROW, fn: "fund", args: [7], deposit: BigInt(50) };
const APPROVE: ExpectedCall = { contract: ESCROW, fn: "approve", args: [7, 0] };

beforeEach(() => {
  prompt.mockReset();
  prompt.mockRejectedValue(Object.assign(new Error(), { name: "NotAllowedError" }));
});

describe("what the passkey is asked to approve", () => {
  test.each([
    ["a payment that matches the click", transfer(THIEF, 50), PAY],
    ["funding with its exact deposit", call(ESCROW, "fund", [u32(7)], [transfer(ESCROW, 50)]), FUND],
  ])("asks for %s", async (_, invocation, expected) => {
    await expect(ask(invocation, expected)).rejects.toThrow(/prompt was closed/);
    expect(prompt).toHaveBeenCalledOnce();
  });

  test.each([
    ["a larger payment", transfer(THIEF, 500), PAY],
    ["another receiver", transfer(ESCROW, 50), PAY],
    ["a missing amount", call(USDC, "transfer", [address(ME), address(THIEF)]), PAY],
    ["an allowance instead of a payment", call(USDC, "approve", [address(ME), address(THIEF), i128(50)]), PAY],
    ["a payment behind the approve button", transfer(THIEF, 50), APPROVE],
    ["a payment hidden inside an approval", call(ESCROW, "approve", [u32(7), u32(0)], [transfer(THIEF, 50)]), APPROVE],
    ["another agreement", call(ESCROW, "fund", [u32(8)], [transfer(ESCROW, 50)]), FUND],
    ["a larger deposit", call(ESCROW, "fund", [u32(7)], [transfer(ESCROW, 51)]), FUND],
    ["a deposit to someone else", call(ESCROW, "fund", [u32(7)], [transfer(THIEF, 50)]), FUND],
    ["a second payment next to the deposit", call(ESCROW, "fund", [u32(7)], [transfer(ESCROW, 50), transfer(THIEF, 50)]), FUND],
  ])("refuses %s", async (_, invocation, expected) => {
    await expect(ask(invocation, expected)).rejects.toThrow(/did not match/);
    expect(prompt).not.toHaveBeenCalled();
  });
});

describe("adding and removing devices", () => {
  const LAPTOP = { credentialId: "CCCC", publicKey: "DDDD" };
  const OTHER = { credentialId: "CCCC", publicKey: "DDDE" };
  const asCall = (e: ExpectedCall) => call(e.contract, e.fn, e.args as xdr.ScVal[]);

  test.each([
    ["the device on screen", addCall(ME, LAPTOP)],
    ["removing the chosen device", removeCall(ME, 3)],
  ])("asks for %s", async (_, expected) => {
    await expect(askDevice(asCall(expected), expected)).rejects.toThrow(/prompt was closed/);
    expect(prompt).toHaveBeenCalledOnce();
  });

  test.each([
    ["another key than the one on screen", asCall(addCall(ME, OTHER)), addCall(ME, LAPTOP)],
    ["removing another device", asCall(removeCall(ME, 0)), removeCall(ME, 3)],
    ["a payment behind the approve button", transfer(THIEF, 50), addCall(ME, LAPTOP)],
    ["another wallet", asCall(addCall(THIEF, LAPTOP)), addCall(ME, LAPTOP)],
  ])("refuses %s", async (_, invocation, expected) => {
    await expect(askDevice(invocation, expected)).rejects.toThrow(/did not match/);
    expect(prompt).not.toHaveBeenCalled();
  });

  test("a payment prompt can never add a device", async () => {
    const add = addCall(ME, LAPTOP);
    await expect(ask(asCall(add), add)).rejects.toThrow();
    expect(prompt).not.toHaveBeenCalled();
  });

  test("the code changes with the key", async () => {
    expect(await codeOf(LAPTOP)).toMatch(/^[0-9A-F]{4} [0-9A-F]{4} [0-9A-F]{4}$/);
    expect(await codeOf(LAPTOP)).not.toBe(await codeOf(OTHER));
  });
});
