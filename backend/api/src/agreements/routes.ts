import { createHash, randomBytes } from "node:crypto";
import { StrKey } from "@stellar/stellar-sdk";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { currentUser, requireUser } from "../auth/sessions.ts";
import type { Ctx } from "../context.ts";
import { badRequest, conflict, forbidden, notFound } from "../errors.ts";
import { parseAmount } from "../stellar/amounts.ts";
import type { EscrowCall, MilestoneTerms } from "../stellar/escrow.ts";
import { activeAddress, ensureWallet } from "../wallet/provision.ts";
import { prepareTx, submitPasskeyTx, submitTx } from "./transactions.ts";
import { agreementsWhere, describeAgreement } from "./views.ts";

const address = z
  .string()
  .refine((v) => StrKey.isValidEd25519PublicKey(v) || StrKey.isValidContract(v), "That is not a valid Stellar address.");
const amount = z.string().transform((text, c) => {
  const value = parseAmount(text);
  if (value === null) c.addIssue({ code: "custom", message: "Enter an amount with up to 7 decimals." });
  return value ?? 0n;
});
export const milestoneList = z
  .array(
    z.object({
      title: z.string().trim().min(1, "Give each milestone a title.").max(100),
      description: z.string().trim().max(2000).default(""),
      amount: amount.refine((v) => v > 0n, "Each amount must be above zero."),
      deliveryDeadline: z.number().int().positive(),
      reviewWindow: z.number().int().min(60, "The review window is at least 1 minute.").max(90 * 86_400),
    }),
  )
  .min(1, "Add at least one milestone.")
  .max(20);

const actionParams = z.object({
  id: z.coerce.number().int().positive(),
  action: z.enum([
    "fund", "cancel", "submit", "approve", "dispute", "claim-silence", "refund", "agree-split", "resolve", "expire-dispute",
  ]),
});
const actionBody = z.object({
  address,
  milestoneIndex: z.number().int().min(0).max(19).optional(),
  deliverableHash: z.string().regex(/^[0-9a-f]{64}$/, "The file fingerprint is not valid.").optional(),
  note: z.string().trim().max(2000).optional(),
  link: z.url({ protocol: /^https?$/, error: "Links must start with http:// or https://." }).max(500).nullish(),
  toFreelancer: amount.optional(),
});

/** Stores the readable text and returns the fingerprint that goes on chain. */
export async function saveBriefs(ctx: Ctx, milestones: z.infer<typeof milestoneList>): Promise<MilestoneTerms[]> {
  const terms: MilestoneTerms[] = [];
  for (const m of milestones) {
    // The salt stops anyone from guessing a short title from its public hash.
    const salt = randomBytes(16).toString("hex");
    const brief = createHash("sha256")
      .update(JSON.stringify({ title: m.title, description: m.description, salt }))
      .digest("hex");
    await ctx.db.query("INSERT INTO briefs (hash, title, description, salt) VALUES ($1, $2, $3, $4)", [
      brief, m.title, m.description, salt,
    ]);
    terms.push({ brief, amount: m.amount, deadline: m.deliveryDeadline, reviewWindow: m.reviewWindow });
  }
  return terms;
}

export function agreementRoutes(app: FastifyInstance, ctx: Ctx) {
  const limited = { config: { rateLimit: { max: 40, timeWindow: "1 minute" } } };

  app.post("/api/agreements/prepare", limited, async (req) => {
    const b = z
      .object({ freelancer: address, client: address, arbiter: address, milestones: milestoneList })
      .parse(req.body);
    const milestones = await saveBriefs(ctx, b.milestones);
    return prepareTx(ctx, {
      source: b.freelancer,
      action: "create",
      call: { fn: "create", freelancer: b.freelancer, client: b.client, arbiter: b.arbiter, milestones },
      context: { milestones: b.milestones.map(({ title, description }) => ({ title, description })) },
    });
  });

  app.post("/api/transactions/submit", limited, async (req) => {
    const b = z
      .union([
        z.object({ signedXdr: z.string().min(1).max(100_000) }),
        z.object({ id: z.string().regex(/^[0-9a-f]{64}$/), signedAuth: z.string().min(1).max(100_000) }),
      ])
      .parse(req.body);
    return "id" in b ? submitPasskeyTx(ctx, b.id, b.signedAuth) : submitTx(ctx, b.signedXdr);
  });

  app.get("/api/agreements", limited, async (req) => {
    const { address: who } = z.object({ address }).parse(req.query);
    const user = await currentUser(ctx, req);
    const mine = await agreementsWhere(ctx, (a) => [a.freelancer, a.client, a.arbiter].includes(who));
    return Promise.all(mine.map((a) => describeAgreement(ctx, a, user)));
  });

  app.get("/api/agreements/:id", async (req) => {
    const { id } = z.object({ id: z.coerce.number().int().positive().max(4_294_967_295) }).parse(req.params);
    const [found] = await ctx.escrow.get([id]);
    if (!found) throw notFound("That agreement does not exist.");
    return describeAgreement(ctx, found, await currentUser(ctx, req));
  });

  app.post("/api/agreements/:id/actions/:action/prepare", limited, async (req) => {
    const { id, action } = actionParams.parse(req.params);
    const b = actionBody.parse(req.body);
    const [a] = await ctx.escrow.get([id]);
    if (!a) throw notFound("That agreement does not exist.");
    const caller = b.address;

    const only = (who: string, name: string) => {
      if (caller !== who) throw forbidden(`Only the ${name} can do that.`);
    };
    const index = () => {
      if (b.milestoneIndex === undefined) throw badRequest("Pick a milestone.");
      return b.milestoneIndex;
    };
    const split = () => {
      if (b.toFreelancer === undefined) throw badRequest("Enter the freelancer's share.");
      return b.toFreelancer;
    };

    let call: EscrowCall;
    switch (action) {
      case "fund": {
        only(a.client, "client");
        const { balances } = await ctx.stellar.account(caller);
        if ((parseAmount(balances.usdc) ?? 0n) < a.total) {
          throw conflict("Not enough test USDC in this wallet. Add test funds first.", "InsufficientBalance");
        }
        call = { fn: "fund", id };
        break;
      }
      case "cancel":
        call = { fn: "cancel", caller, id };
        break;
      case "submit":
        only(a.freelancer, "freelancer");
        if (!b.deliverableHash) throw badRequest("Add the file you are delivering.");
        call = { fn: "submit", id, index: index(), deliverable: b.deliverableHash };
        break;
      case "approve":
      case "refund":
        only(a.client, "client");
        call = { fn: action, id, index: index() };
        break;
      case "claim-silence":
        only(a.freelancer, "freelancer");
        call = { fn: "claim_on_silence", id, index: index() };
        break;
      case "dispute":
        call = { fn: "dispute", caller, id, index: index() };
        break;
      case "expire-dispute":
        call = { fn: "expire_dispute", caller, id, index: index() };
        break;
      case "agree-split":
        call = { fn: "agree_split", caller, id, index: index(), toFreelancer: split() };
        break;
      case "resolve":
        only(a.arbiter, "arbiter");
        call = { fn: "resolve", id, index: index(), toFreelancer: split() };
        break;
    }
    return prepareTx(ctx, {
      source: caller,
      action,
      call,
      agreementId: id,
      index: b.milestoneIndex,
      context: action === "submit" ? { note: b.note, link: b.link ?? null, deliverable: b.deliverableHash } : {},
    });
  });

  app.post("/api/withdrawals/prepare", limited, async (req) => {
    const { address: who } = z.object({ address }).parse(req.body);
    return prepareTx(ctx, { source: who, action: "withdraw", call: { fn: "withdraw", who } });
  });

  // Public proof of what is deployed, used by the judge page.
  app.get("/api/network", async () => ({
    network: ctx.config.STELLAR_NETWORK,
    escrow: ctx.config.PROVABYTE_ESCROW_CONTRACT_ID,
    usdcContract: ctx.config.TESTNET_USDC_CONTRACT_ID,
    usdcIssuer: ctx.config.TESTNET_USDC_ISSUER,
    arbiter: await platformArbiter(ctx),
    googleSignIn: Boolean(ctx.config.GOOGLE_CLIENT_ID && ctx.config.GOOGLE_CLIENT_SECRET),
  }));

  app.get("/api/disputes", async (req) => {
    const user = await requireUser(ctx, req);
    if (user.role !== "arbiter") throw forbidden("This page is for arbiters.");
    const me = activeAddress(await ensureWallet(ctx, user.id));
    const open = await agreementsWhere(
      ctx,
      (a) => a.arbiter === me && a.milestones.some((m) => m.status === "Disputed"),
    );
    return { disputes: await Promise.all(open.map((a) => describeAgreement(ctx, a, user))) };
  });
}

export async function platformArbiter(ctx: Ctx): Promise<string | null> {
  const [row] = await ctx.db.query(
    `SELECT w.public_key FROM users u JOIN wallets w ON w.user_id = u.id
     WHERE u.role = 'arbiter' ORDER BY u.created_at LIMIT 1`,
  );
  return row?.public_key ?? null;
}
