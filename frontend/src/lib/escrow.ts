import { StrKey } from "@stellar/stellar-sdk";
import { TOKEN_DECIMALS } from "@/config";
import deployment from "@/data/deployment.json";
import { api } from "@/lib/api";
import { approveWithPasskey, type ExpectedCall } from "@/lib/passkey";
import { currentWallet } from "@/lib/session";
import { signXdr } from "@/lib/wallet";
import type { ActionExtra, ActionName, CreateAgreementBody, MilestoneBody, PreparedTx, SubmitResult } from "@/types";

// ---- What the form holds (text, as typed) ----
export type ReviewUnit = "minutes" | "hours" | "days";
export type MilestoneForm = {
  title: string;
  description: string;
  amount: string;
  deadline: string;
  review: string;
  reviewUnit: ReviewUnit;
};
export type AgreementForm = { freelancer: string; client: string; arbiter: string; milestones: MilestoneForm[] };

const UNIT = BigInt(10 ** TOKEN_DECIMALS);
const UNIT_SECONDS: Record<ReviewUnit, number> = { minutes: 60, hours: 3600, days: 86400 };
const MAX_REVIEW_SECONDS = 90 * 86400;

export const newMilestone = (): MilestoneForm => ({
  title: "",
  description: "",
  amount: "",
  deadline: "",
  review: "5",
  reviewUnit: "days",
});

export function describeReview(m: Pick<MilestoneForm, "review" | "reviewUnit">): string {
  return `${m.review || "0"} ${m.review === "1" ? m.reviewUnit.slice(0, -1) : m.reviewUnit}`;
}

// "12.5" -> 125000000n. Returns null if the text is not a valid amount.
export function parseAmount(text: string): bigint | null {
  const m = /^(\d+)(?:\.(\d{1,7}))?$/.exec(text.trim());
  if (!m) return null;
  const frac = (m[2] ?? "").padEnd(TOKEN_DECIMALS, "0");
  return BigInt(m[1]) * UNIT + BigInt(frac);
}

// 125000000n -> "12.5"
export function formatAmount(value: bigint): string {
  const whole = value / UNIT;
  const frac = (value % UNIT).toString().padStart(TOKEN_DECIMALS, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole.toString();
}

// Adds up the amounts typed so far. Safe to call while rendering (it never reads the clock).
export function sumAmounts(milestones: MilestoneForm[]): bigint | null {
  let total = BigInt(0);
  let any = false;
  for (const m of milestones) {
    const amount = parseAmount(m.amount);
    if (amount !== null && amount > BigInt(0)) {
      total += amount;
      any = true;
    }
  }
  return any ? total : null;
}

export type MilestonesResult = { milestones: MilestoneBody[]; errors: string[] };

// Turns typed text into API values, collecting every problem at once.
export function buildMilestones(forms: MilestoneForm[]): MilestonesResult {
  const errors: string[] = [];
  const milestones: MilestoneBody[] = [];
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (forms.length === 0) errors.push("Add at least one milestone.");

  forms.forEach((m, i) => {
    const problem = (text: string) => errors.push(`Milestone ${i + 1}: ${text}`);
    const amount = parseAmount(m.amount);
    const deadlineMs = new Date(m.deadline).getTime();
    const deliveryDeadline = Math.floor(deadlineMs / 1000);
    const reviewWindow = Number(m.review) * UNIT_SECONDS[m.reviewUnit];

    if (!m.title.trim()) return problem("add a title.");
    if (amount === null || amount <= BigInt(0)) return problem(`enter an amount above 0 (up to ${TOKEN_DECIMALS} decimals).`);
    if (Number.isNaN(deadlineMs)) return problem("pick a delivery deadline.");
    if (deliveryDeadline <= nowSeconds) return problem("the delivery deadline must be in the future.");
    if (!/^\d+$/.test(m.review) || reviewWindow < 60 || reviewWindow > MAX_REVIEW_SECONDS) {
      return problem("the review window must be a whole number, between 1 minute and 90 days.");
    }
    milestones.push({
      title: m.title.trim(),
      description: m.description.trim(),
      amount: formatAmount(amount),
      deliveryDeadline,
      reviewWindow,
    });
  });
  return { milestones, errors };
}

// G is a classic account. C is a passkey wallet, which is a contract.
export const isAddress = (v: string) => StrKey.isValidEd25519PublicKey(v) || StrKey.isValidContract(v);

export type BuildResult = { ok: true; body: CreateAgreementBody } | { ok: false; errors: string[] };

export function buildCreateAgreementBody(form: AgreementForm): BuildResult {
  const freelancer = form.freelancer.trim();
  const client = form.client.trim();
  const arbiter = form.arbiter.trim();
  const { milestones, errors } = buildMilestones(form.milestones);

  const people = { Freelancer: freelancer, Client: client, Arbiter: arbiter };
  const partyErrors = Object.entries(people)
    .filter(([, value]) => !isAddress(value))
    .map(([label]) => `${label} address is not a valid Stellar address (starts with G or C).`);
  if (new Set(Object.values(people)).size !== 3) {
    partyErrors.push("Freelancer, client and arbiter must be three different addresses.");
  }

  const all = [...partyErrors, ...errors];
  return all.length > 0 ? { ok: false, errors: all } : { ok: true, body: { freelancer, client, arbiter, milestones } };
}

const onEscrow = (fn: string, ...args: ExpectedCall["args"]): ExpectedCall => ({ contract: deployment.escrow, fn, args });

// The same call the contract will see, worked out here from the button that was pressed.
function actionCall(id: number, action: ActionName, me: string, extra: ActionExtra): ExpectedCall {
  const index = extra.milestoneIndex;
  const share = extra.toFreelancer === undefined ? undefined : (parseAmount(extra.toFreelancer) ?? undefined);
  switch (action) {
    case "fund": return onEscrow("fund", id);
    case "cancel": return onEscrow("cancel", me, id);
    case "submit": return onEscrow("submit", id, index);
    case "approve": return onEscrow("approve", id, index);
    case "refund": return onEscrow("refund", id, index);
    case "claim-silence": return onEscrow("claim_on_silence", id, index);
    case "dispute": return onEscrow("dispute", me, id, index);
    case "expire-dispute": return onEscrow("expire_dispute", me, id, index);
    case "agree-split": return onEscrow("agree_split", me, id, index, share);
    case "resolve": return onEscrow("resolve", id, index, share);
  }
}

// The API builds the transaction, the active wallet signs it, and the API sends it.
async function signAndSubmit(prepared: PreparedTx, address: string, expected: ExpectedCall): Promise<SubmitResult> {
  if ("auth" in prepared) {
    const passkey = currentWallet()?.passkey;
    if (!passkey) throw new Error("Sign in with your passkey first.");
    return api.submitSignature(prepared.id, await approveWithPasskey(prepared, { address, passkey }, expected));
  }
  const signedXdr = await signXdr(prepared.xdr, address);
  return api.submitTransaction(signedXdr);
}

export async function createAgreement(
  body: CreateAgreementBody,
  address: string,
): Promise<{ agreementId: number; txHash: string }> {
  const prepared = await api.prepareCreateAgreement(body);
  const result = await signAndSubmit(prepared, address, onEscrow("create", address));
  if (result.agreementId === undefined) throw new Error("The API did not return an agreement ID.");
  return { agreementId: result.agreementId, txHash: result.txHash };
}

export async function sendOffer(conversationId: string, milestones: MilestoneBody[], address: string) {
  return signAndSubmit(await api.prepareOffer(conversationId, milestones), address, onEscrow("create", address));
}

export async function withdraw(address: string) {
  return signAndSubmit(await api.prepareWithdrawal(address), address, onEscrow("withdraw", address));
}

export async function sendUsdc(from: string, to: string, amount: string) {
  const expected = { contract: deployment.usdc.contract, fn: "transfer", args: [from, to, parseAmount(amount) ?? undefined] };
  return signAndSubmit(await api.prepareSend(to, amount), from, expected);
}

/** The receiver comes from this file and the price from the screen, so our API cannot change either. */
export async function buyBytes(from: string, bytes: number, priceUsdc: string) {
  const expected = {
    contract: deployment.usdc.contract,
    fn: "transfer",
    args: [from, deployment.usdc.treasury, parseAmount(priceUsdc) ?? BigInt(-1)],
  };
  return signAndSubmit(await api.prepareBytes(bytes), from, expected);
}

export async function runAction(
  agreementId: number,
  action: ActionName,
  address: string,
  extra: ActionExtra = {},
  total?: string, // The amount shown on screen, checked again before a passkey approves it.
): Promise<SubmitResult> {
  const prepared = await api.prepareAction(agreementId, action, address, extra);
  return signAndSubmit(prepared, address, { ...actionCall(agreementId, action, address, extra), deposit: parseAmount(total ?? "") ?? undefined });
}

// SHA-256 fingerprint of a delivered file, as hex.
export async function sha256Hex(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
