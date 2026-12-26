import { credit } from "../bytes/ledger.ts";
import type { Ctx } from "../context.ts";
import { badRequest, conflict, upstream } from "../errors.ts";
import { withLock } from "../mutex.ts";
import type { EscrowCall } from "../stellar/escrow.ts";
import { assertSamePermission } from "../stellar/smart-auth.ts";
import { Networks, StrKey, TransactionBuilder, xdr as Xdr } from "@stellar/stellar-sdk";

// Off-chain details that belong to a transaction, applied only once it succeeds.
export interface TxContext {
  conversationId?: string;
  senderId?: string;
  milestones?: { title: string; description: string }[];
  note?: string;
  link?: string | null;
  deliverable?: string;
  addDevice?: { userId: string; credentialId: string; publicKey: string; backup: string | null; label: string };
  removeDevice?: { userId: string; credentialId: string };
  buyBytes?: { userId: string; bytes: number };
}

export async function prepareTx(
  ctx: Ctx,
  input: { source: string; action: string; call: EscrowCall; agreementId?: number; index?: number; context?: TxContext },
) {
  if (StrKey.isValidContract(input.source)) {
    const { id, invocation, auth, latestLedger } = await ctx.escrow.preparePasskey(input.source, input.call);
    await ctx.db.query(
      `INSERT INTO transactions (hash, action, address, agreement_id, milestone_index, context, invocation, auth)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [id, input.action, input.source, input.agreementId ?? null, input.index ?? null, JSON.stringify(input.context ?? {}), invocation, auth],
    );
    return { id, auth, latestLedger };
  }
  const { xdr, hash } = await ctx.escrow.prepare(input.source, input.call);
  await ctx.db.query(
    `INSERT INTO transactions (hash, action, address, agreement_id, milestone_index, context)
     VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (hash) DO NOTHING`,
    [hash, input.action, input.source, input.agreementId ?? null, input.index ?? null, JSON.stringify(input.context ?? {})],
  );
  return { xdr };
}

const EVENT_TEXT: Record<string, string> = {
  create: "Offer sent",
  fund: "Escrow funded",
  cancel: "Offer cancelled",
  submit: "Work delivered",
  approve: "Milestone approved and paid",
  "claim-silence": "Review window passed in silence. Freelancer claimed the payment",
  refund: "Deadline missed. Client refunded",
  dispute: "Dispute opened. The milestone is frozen",
  "agree-split": "Split proposed or accepted",
  resolve: "Arbiter decided the split",
  "expire-dispute": "Arbiter stayed silent. Milestone split evenly",
};

/** Reads the final result from the network and records its effects exactly once. */
export function settleTx(ctx: Ctx, hash: string, attempts: number) {
  return withLock(`tx:${hash}`, async () => {
    const [row] = await ctx.db.query("SELECT * FROM transactions WHERE hash = $1", [hash]);
    if (!row) throw badRequest("Provabyte did not prepare this transaction.");
    if (row.status === "success") return { txHash: hash, agreementId: row.agreement_id ?? undefined };
    if (row.status === "failed") throw conflict("This transaction failed on the network. Try again.", "TxFailed");

    const outcome = await ctx.escrow.outcome(hash, attempts);
    if (outcome.status === "pending") throw upstream("The network is still working on it. Refresh in a moment.", "TxPending");
    if (outcome.status === "failed") {
      await ctx.db.query("UPDATE transactions SET status = 'failed' WHERE hash = $1", [hash]);
      throw conflict("This transaction failed on the network. Refresh and try again.", "TxFailed");
    }

    const agreementId: number | null = row.action === "create" ? Number(outcome.value) : row.agreement_id;
    const extra = (typeof row.context === "string" ? JSON.parse(row.context) : row.context) as TxContext;
    await ctx.db.tx(async (q) => {
      const claimed = await q.query(
        "UPDATE transactions SET status = 'success', agreement_id = $2 WHERE hash = $1 AND status <> 'success' RETURNING hash",
        [hash, agreementId],
      );
      if (claimed.length === 0) return;
      if (row.action === "create") {
        await q.query(
          `INSERT INTO agreement_terms (agreement_id, conversation_id, milestones) VALUES ($1, $2, $3)
           ON CONFLICT DO NOTHING`,
          [agreementId, extra.conversationId ?? null, JSON.stringify(extra.milestones ?? [])],
        );
      }
      if (row.action === "submit") {
        await q.query(
          `INSERT INTO deliveries (agreement_id, milestone_index, file_hash, note, link)
           VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
          [agreementId, row.milestone_index, extra.deliverable, extra.note ?? "", extra.link ?? null],
        );
      }
      if (extra.addDevice) {
        const d = extra.addDevice;
        await q.query(
          `INSERT INTO passkeys (credential_id, user_id, public_key, backup, label, rule_id)
           VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
          [d.credentialId, d.userId, d.publicKey, d.backup, d.label, (outcome.value as { id: number }).id],
        );
      }
      if (extra.removeDevice) {
        const d = extra.removeDevice;
        await q.query("DELETE FROM passkeys WHERE credential_id = $1 AND user_id = $2", [d.credentialId, d.userId]);
      }
      if (extra.buyBytes) await credit(q, extra.buyBytes.userId, extra.buyBytes.bytes, hash);
      const [terms] = await q.query("SELECT conversation_id FROM agreement_terms WHERE agreement_id = $1", [agreementId]);
      if (terms?.conversation_id && EVENT_TEXT[row.action]) {
        await q.query(
          `INSERT INTO messages (conversation_id, sender_id, kind, body, event, agreement_id, milestone_index, tx_hash)
           VALUES ($1, (SELECT user_id FROM wallets WHERE public_key = $2 OR
                        (active_mode = 'varial' AND varial_public_key = $2) LIMIT 1),
                   'event', $3, $4, $5, $6, $7)`,
          [terms.conversation_id, row.address, EVENT_TEXT[row.action], row.action, agreementId, row.milestone_index, hash],
        );
      }
    });
    return { txHash: hash, agreementId: agreementId ?? undefined };
  });
}

export async function submitTx(ctx: Ctx, signedXdr: string) {
  let hash: string;
  try {
    hash = Buffer.from(TransactionBuilder.fromXDR(signedXdr, Networks.TESTNET).hash()).toString("hex");
  } catch {
    throw badRequest("That is not a valid testnet transaction.");
  }
  const [row] = await ctx.db.query("SELECT status FROM transactions WHERE hash = $1", [hash]);
  if (!row) throw badRequest("Provabyte did not prepare this transaction.");
  if (row.status === "prepared") {
    await ctx.escrow.send(signedXdr);
    await ctx.db.query("UPDATE transactions SET status = 'sent' WHERE hash = $1 AND status = 'prepared'", [hash]);
  }
  return settleTx(ctx, hash, 40);
}

/** A passkey wallet hands back a signed permission; we wrap it in a transaction and pay the fee. */
export async function submitPasskeyTx(ctx: Ctx, id: string, signedAuth: string) {
  const [row] = await ctx.db.query("SELECT invocation, auth, status FROM transactions WHERE hash = $1", [id]);
  if (!row?.invocation) throw badRequest("Provabyte did not prepare this transaction.");
  if (row.status !== "prepared") throw conflict("This was already sent. Refresh the page.", "AlreadySent");
  let signed: Xdr.SorobanAuthorizationEntry;
  try {
    signed = Xdr.SorobanAuthorizationEntry.fromXdr(signedAuth, "base64");
  } catch {
    throw badRequest("That is not a valid signature.");
  }
  assertSamePermission(Xdr.SorobanAuthorizationEntry.fromXdr(row.auth, "base64"), signed);

  let hash = "";
  await ctx.escrow.sendPasskey(row.invocation, signedAuth, async (final) => {
    // The real hash is only known now. Claiming the row here also stops a double send.
    const claimed = await ctx.db.query(
      "UPDATE transactions SET hash = $2, status = 'sent' WHERE hash = $1 AND status = 'prepared' RETURNING hash",
      [id, final],
    );
    if (claimed.length === 0) throw conflict("This was already sent. Refresh the page.", "AlreadySent");
    hash = final;
  });
  return settleTx(ctx, hash, 10);
}

// Picks up transactions that were sent but not recorded, for example after a restart.
export async function sweepTxs(ctx: Ctx) {
  const rows = await ctx.db.query(
    "SELECT hash FROM transactions WHERE status = 'sent' AND created_at > now() - interval '1 day' LIMIT 50",
  );
  for (const { hash } of rows) await settleTx(ctx, hash, 1).catch(() => {});
}
