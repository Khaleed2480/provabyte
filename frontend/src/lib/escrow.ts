import { StrKey } from "@stellar/stellar-sdk";
import { TOKEN_DECIMALS } from "@/config";
import { api } from "@/lib/api";
import { signXdr } from "@/lib/wallet";
import type { ActionExtra, ActionName, CreateAgreementBody, PreparedTx, SubmitResult } from "@/types";

// ---- What the form holds (text, as typed) ----
export type MilestoneForm = { title: string; amount: string; deadline: string; reviewDays: string };
export type AgreementForm = { freelancer: string; client: string; arbiter: string; milestones: MilestoneForm[] };

const UNIT = BigInt(10 ** TOKEN_DECIMALS);
const DAY_SECONDS = 86400;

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

export type BuildResult =
  | { ok: true; body: CreateAgreementBody; total: bigint }
  | { ok: false; errors: string[] };

export function buildCreateAgreementBody(form: AgreementForm): BuildResult {
  const errors: string[] = [];

  for (const [label, value] of [
    ["Freelancer", form.freelancer],
    ["Client", form.client],
    ["Arbiter", form.arbiter],
  ] as const) {
    if (!StrKey.isValidEd25519PublicKey(value.trim())) {
      errors.push(`${label} address is not a valid Stellar address (starts with G).`);
    }
  }
  const people = [form.freelancer.trim(), form.client.trim(), form.arbiter.trim()];
  if (new Set(people).size !== 3) errors.push("Freelancer, client and arbiter must be three different addresses.");

  if (form.milestones.length === 0) errors.push("Add at least one milestone.");

  const nowSeconds = Math.floor(Date.now() / 1000);
  const milestones: CreateAgreementBody["milestones"] = [];
  let total = BigInt(0);

  form.milestones.forEach((m, i) => {
    const n = i + 1;
    if (!m.title.trim()) {
      errors.push(`Milestone ${n}: add a title.`);
      return;
    }
    const amount = parseAmount(m.amount);
    if (amount === null || amount <= BigInt(0)) {
      errors.push(`Milestone ${n}: enter an amount above 0 (up to ${TOKEN_DECIMALS} decimals).`);
      return;
    }
    const deadlineMs = new Date(m.deadline).getTime();
    if (Number.isNaN(deadlineMs)) {
      errors.push(`Milestone ${n}: pick a delivery deadline.`);
      return;
    }
    const deliveryDeadline = Math.floor(deadlineMs / 1000);
    if (deliveryDeadline <= nowSeconds) {
      errors.push(`Milestone ${n}: the delivery deadline must be in the future.`);
      return;
    }
    const days = Number(m.reviewDays);
    if (!Number.isInteger(days) || days < 1) {
      errors.push(`Milestone ${n}: the review window must be a whole number of days, at least 1.`);
      return;
    }
    milestones.push({
      title: m.title.trim(),
      amount: formatAmount(amount),
      deliveryDeadline,
      reviewWindow: days * DAY_SECONDS,
    });
    total += amount;
  });

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    total,
    body: {
      freelancer: form.freelancer.trim(),
      client: form.client.trim(),
      arbiter: form.arbiter.trim(),
      milestones,
    },
  };
}

// The API builds the transaction, Freighter signs it, the API sends it. The API never sees a key.
async function signAndSubmit(prepared: PreparedTx, address: string): Promise<SubmitResult> {
  const signedXdr = await signXdr(prepared.xdr, address);
  return api.submitTransaction(signedXdr);
}

export async function createAgreement(
  body: CreateAgreementBody,
  address: string,
): Promise<{ agreementId: number; txHash: string }> {
  const prepared = await api.prepareCreateAgreement(body);
  const result = await signAndSubmit(prepared, address);
  if (result.agreementId === undefined) throw new Error("The API did not return an agreement ID.");
  return { agreementId: result.agreementId, txHash: result.txHash };
}

export async function runAction(
  agreementId: number,
  action: ActionName,
  address: string,
  extra: ActionExtra = {},
): Promise<SubmitResult> {
  const prepared = await api.prepareAction(agreementId, action, address, extra);
  return signAndSubmit(prepared, address);
}

// SHA-256 fingerprint of a delivered file, as hex.
export async function sha256Hex(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
