import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { currentUser, requireUser } from "../auth/sessions.ts";
import type { Ctx } from "../context.ts";
import { forbidden, notFound } from "../errors.ts";

// Only http and https, so a stored link can never be a script.
const link = z.url({ protocol: /^https?$/, error: "Links must start with http:// or https://." }).max(500);
const listingFields = z.object({
  title: z.string().trim().min(1, "Add a title.").max(120),
  category: z.string().trim().min(1, "Pick a category.").max(40),
  description: z.string().trim().min(1, "Add a description.").max(5000),
  startingPriceUsdc: z.number().positive("The price must be above zero.").max(1_000_000).multipleOf(0.01),
  deliveryDays: z.number().int().min(1, "Delivery takes at least 1 day.").max(365),
  sampleLinks: z.array(link).max(10),
});
const newListing = listingFields.extend({ sampleLinks: listingFields.shape.sampleLinks.default([]) });
const listingPatch = listingFields.partial().extend({ status: z.enum(["active", "paused"]).optional() });
const profileBody = z.object({
  displayName: z.string().trim().min(1).max(60).optional(),
  avatarUrl: z.union([link, z.literal("").transform(() => null)]).nullable().optional(),
  headline: z.string().trim().max(120),
  bio: z.string().trim().max(3000),
  skills: z.array(z.string().trim().min(1).max(40)).max(30),
  portfolioLinks: z.array(link).max(10),
});
const idParam = z.object({ id: z.uuid("Not found.") });

const numeric = z.coerce.number().positive().optional().catch(undefined);
const browse = z.object({
  q: z.string().max(200).optional(),
  category: z.string().max(40).optional(),
  maxPrice: numeric,
  maxDays: numeric,
  sort: z.enum(["newest", "price_asc", "price_desc", "fastest"]).catch("newest"),
});
const ORDER = {
  newest: "l.created_at DESC",
  price_asc: "l.starting_price_usdc ASC, l.created_at DESC",
  price_desc: "l.starting_price_usdc DESC, l.created_at DESC",
  fastest: "l.delivery_days ASC, l.created_at DESC",
};

const SELECT = `SELECT l.*, u.display_name, p.avatar_url, COALESCE(p.headline, '') AS headline
  FROM listings l JOIN users u ON u.id = l.freelancer_id
  LEFT JOIN freelancer_profiles p ON p.user_id = l.freelancer_id`;

const toListing = (r: any) => ({
  id: r.id,
  freelancerId: r.freelancer_id,
  freelancer: { id: r.freelancer_id, displayName: r.display_name, avatarUrl: r.avatar_url, headline: r.headline },
  title: r.title,
  category: r.category,
  description: r.description,
  startingPriceUsdc: Number(r.starting_price_usdc),
  deliveryDays: r.delivery_days,
  sampleLinks: r.sample_links,
  status: r.status,
  createdAt: new Date(r.created_at).toISOString(),
  updatedAt: new Date(r.updated_at).toISOString(),
});

// "logo des" -> "logo:* & des:*", so results appear while someone is still typing.
export function toSearch(q: string): string | null {
  const words = q.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.slice(0, 8) ?? [];
  return words.length > 0 ? words.map((w) => `${w}:*`).join(" & ") : null;
}

export function marketplaceRoutes(app: FastifyInstance, ctx: Ctx) {
  const listingById = async (id: string) => (await ctx.db.query(`${SELECT} WHERE l.id = $1`, [id]))[0];

  async function ownListing(id: string, userId: string) {
    const row = await listingById(id);
    if (!row) throw notFound("That listing does not exist.");
    if (row.freelancer_id !== userId) throw forbidden("This is not your listing.");
    return row;
  }

  async function profileOf(id: string, viewerId?: string) {
    const [row] = await ctx.db.query(
      `SELECT u.id, u.display_name, p.avatar_url, p.headline, p.bio, p.skills, p.portfolio_links, p.updated_at
       FROM users u LEFT JOIN freelancer_profiles p ON p.user_id = u.id
       WHERE u.id = $1 AND (u.role = 'freelancer' OR u.id = $2
         OR EXISTS (SELECT 1 FROM listings l WHERE l.freelancer_id = u.id)
         OR EXISTS (SELECT 1 FROM proposals r WHERE r.freelancer_id = u.id))`,
      [id, viewerId ?? null],
    );
    if (!row) throw notFound("That freelancer does not exist.");
    const listings = await ctx.db.query(
      `${SELECT} WHERE l.freelancer_id = $1 AND (l.status = 'active' OR $2::boolean) ORDER BY l.created_at DESC`,
      [id, viewerId === id],
    );
    return {
      id: row.id,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      headline: row.headline ?? "",
      bio: row.bio ?? "",
      skills: row.skills ?? [],
      portfolioLinks: row.portfolio_links ?? [],
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
      listings: listings.map(toListing),
    };
  }

  app.get("/api/listings", async (req) => {
    const f = browse.parse(req.query);
    const where = ["l.status = 'active'"];
    const params: unknown[] = [];
    const add = (sql: string, value: unknown) => {
      params.push(value);
      where.push(sql.replace("?", `$${params.length}`));
    };
    const search = f.q ? toSearch(f.q) : null;
    if (search) add("l.search @@ to_tsquery('english', ?)", search);
    if (f.category) add("l.category = ?", f.category);
    if (f.maxPrice) add("l.starting_price_usdc <= ?", f.maxPrice);
    if (f.maxDays) add("l.delivery_days <= ?", Math.floor(f.maxDays));
    const rows = await ctx.db.query(
      `${SELECT} WHERE ${where.join(" AND ")} ORDER BY ${ORDER[f.sort]} LIMIT 100`,
      params,
    );
    return { listings: rows.map(toListing) };
  });

  app.get("/api/listings/mine", async (req) => {
    const user = await requireUser(ctx, req);
    const rows = await ctx.db.query(`${SELECT} WHERE l.freelancer_id = $1 ORDER BY l.created_at DESC`, [user.id]);
    return { listings: rows.map(toListing) };
  });

  app.get("/api/listings/:id", async (req) => {
    const { id } = idParam.parse(req.params);
    const row = await listingById(id);
    if (!row || (row.status !== "active" && (await currentUser(ctx, req))?.id !== row.freelancer_id)) {
      throw notFound("That listing does not exist.");
    }
    return { listing: toListing(row) };
  });

  app.post(
    "/api/listings",
    { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } },
    async (req, reply) => {
      const user = await requireUser(ctx, req);
      if (user.role !== "freelancer") throw forbidden("Switch your account to freelancer to publish a service.");
      const b = newListing.parse(req.body);
      const [made] = await ctx.db.query(
        `INSERT INTO listings (freelancer_id, title, category, description, starting_price_usdc, delivery_days, sample_links)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [user.id, b.title, b.category, b.description, b.startingPriceUsdc, b.deliveryDays, b.sampleLinks],
      );
      return reply.status(201).send({ listing: toListing(await listingById(made!.id)) });
    },
  );

  app.patch("/api/listings/:id", async (req) => {
    const user = await requireUser(ctx, req);
    const { id } = idParam.parse(req.params);
    await ownListing(id, user.id);
    const b = listingPatch.parse(req.body);
    await ctx.db.query(
      `UPDATE listings SET title = COALESCE($2, title), category = COALESCE($3, category),
         description = COALESCE($4, description), starting_price_usdc = COALESCE($5, starting_price_usdc),
         delivery_days = COALESCE($6, delivery_days), sample_links = COALESCE($7, sample_links),
         status = COALESCE($8, status), updated_at = now()
       WHERE id = $1`,
      [
        id, b.title ?? null, b.category ?? null, b.description ?? null, b.startingPriceUsdc ?? null,
        b.deliveryDays ?? null, b.sampleLinks ?? null, b.status ?? null,
      ],
    );
    return { listing: toListing(await listingById(id)) };
  });

  app.delete("/api/listings/:id", async (req) => {
    const user = await requireUser(ctx, req);
    const { id } = idParam.parse(req.params);
    await ownListing(id, user.id);
    await ctx.db.query("DELETE FROM listings WHERE id = $1", [id]);
    return { ok: true };
  });

  app.get("/api/freelancers/:id", async (req) => {
    const { id } = idParam.parse(req.params);
    return { profile: await profileOf(id, (await currentUser(ctx, req))?.id) };
  });

  app.patch("/api/freelancers/me", async (req) => {
    const user = await requireUser(ctx, req);
    const b = profileBody.parse(req.body);
    await ctx.db.tx(async (q) => {
      if (b.displayName) await q.query("UPDATE users SET display_name = $2 WHERE id = $1", [user.id, b.displayName]);
      await q.query(
        `INSERT INTO freelancer_profiles (user_id, avatar_url, headline, bio, skills, portfolio_links)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id) DO UPDATE SET headline = $3, bio = $4, skills = $5, portfolio_links = $6,
           avatar_url = CASE WHEN $7::boolean THEN $2 ELSE freelancer_profiles.avatar_url END, updated_at = now()`,
        [user.id, b.avatarUrl ?? null, b.headline, b.bio, b.skills, b.portfolioLinks, b.avatarUrl !== undefined],
      );
    });
    return { profile: await profileOf(user.id, user.id) };
  });
}
