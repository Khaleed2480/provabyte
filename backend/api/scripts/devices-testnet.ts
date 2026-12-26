// Proves on testnet that a second device can join a passkey wallet, pay on its own, and lock out
// a lost first device. Usage: npm run e2e:devices (API must be running)
import { readFileSync, writeFileSync } from "node:fs";
import { challengeFor } from "../src/auth/passkeys.ts";
import { Person } from "./passkey-person.ts";

const PROOF = new URL("../../../frontend/src/data/evidence.json", import.meta.url);
const start = Date.now();
const [phone, laptop, friend] = [new Person("phone"), new Person("laptop"), new Person("friend")];
const refused = (job: Promise<unknown>, what: string) =>
  job.then(
    () => { throw new Error(`not refused: ${what}`); },
    (e: Error) => {
      if (e.message.startsWith("not refused")) throw e;
      console.log(`  refused, ${what}: ${e.message.split(": ").at(-1)}`);
    },
  );
const pay = async (from: Person) =>
  from.approve(await from.call("POST", "/api/wallet/send/prepare", { to: friend.address, amount: "5" }));

console.log("1. the phone signs up, the laptop asks to join");
await Promise.all([phone.signUp("client"), friend.signUp("freelancer")]);
await phone.call("POST", "/api/wallet/faucet");
const { token } = await phone.call("POST", "/api/wallet/devices/link");
const { nonce } = await laptop.call("POST", "/api/auth/passkey/options", { kind: "register" });
await laptop.call("POST", "/api/device-link/ask", { token, nonce, label: "Laptop", response: laptop.key.create(challengeFor(nonce)) });
await refused(laptop.signIn(), "the laptop before approval");

console.log("2. the phone approves it on chain");
const credentialId = laptop.key.credentialId;
const ask = () => phone.call("POST", "/api/wallet/devices/approve/prepare", { credentialId });
await refused(phone.changeDevices(await ask(), laptop.key), "the laptop approving itself");
const add = await phone.changeDevices(await ask());
await laptop.signIn();
const wallet = await laptop.call("GET", "/api/wallet/me");
[laptop.address, laptop.ruleId] = [wallet.managedPublicKey, wallet.passkey.ruleId];
if (laptop.address !== phone.address) throw new Error("the laptop got another wallet");

console.log("3. each device pays alone, then the phone is lost");
const paidByLaptop = await pay(laptop);
await pay(phone);
const stolen = await phone.call("POST", "/api/wallet/send/prepare", { to: friend.address, amount: "5" });
const remove = await laptop.changeDevices(await laptop.call("POST", "/api/wallet/devices/remove/prepare", { credentialId: phone.key.credentialId }));
await refused(phone.approve(stolen), "a payment from the lost phone");
await refused(phone.call("GET", "/api/wallet/me"), "the lost phone's session");
await refused(phone.signIn(), "the lost phone signing in");
const paidAfter = await pay(laptop);
const left = Number((await laptop.call("GET", "/api/wallet/me")).balances.usdc);
if (left !== 85) throw new Error(`unexpected balance: ${left}`);

const all = JSON.parse(readFileSync(PROOF, "utf8"));
all.devices = {
  at: new Date().toISOString(), wallet: laptop.address,
  steps: { add: add.txHash, paidByNewDevice: paidByLaptop.txHash, remove: remove.txHash, paidAfterRemoval: paidAfter.txHash },
};
writeFileSync(PROOF, JSON.stringify(all, null, 2) + "\n");
console.log(`done in ${Math.round((Date.now() - start) / 1000)}s: 85 left, the phone is locked out`);
