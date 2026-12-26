# Provabyte API

Fastify, TypeScript and Postgres. Setup and commands are in the [main README](../../README.md). Each folder in `src` holds the endpoints of one part, in its `routes.ts` file.

## Deploying

It needs a host that keeps a process running, such as Railway, and a Postgres database.

1. Set the service root to `backend/api`, with start command `npm start`.
2. Set every variable in `.env.example`. `FRONTEND_URL` must be the exact site address, and `DATABASE_URL` your Postgres.
3. On Vercel, set `API_ORIGIN` to this service's address and redeploy the site.
4. For Google sign-in, register `https://<your site>/api/auth/google/callback` and use it as `GOOGLE_CALLBACK_URL`.

Passkeys only work on the exact host in `FRONTEND_URL`. Choose the final address before anyone signs up, because moving later locks those accounts out. On any other address, such as a Vercel preview, passkeys fail and only email works.

Tables are created on first start. Run one instance only: the locks that protect the faucet and treasury live in memory.

Keep `WALLET_ENCRYPTION_KEY` safe. Without it, no built-in wallet can sign again.
