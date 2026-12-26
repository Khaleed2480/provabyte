# Provabyte

**Escrow you cannot be ghosted on.**

Provabyte is a freelance marketplace on Stellar testnet. Every milestone is a promise with two clocks: one for delivery and one for review. The money sits in a Soroban contract, and the clocks decide what happens when someone goes quiet.

Most escrow holds the money until the client approves. If the client disappears, so does the payment. Here, every stalemate ends without the silent person.

## How a job runs

1. A freelancer publishes a service. A client finds it and opens a chat.
2. The freelancer sends an offer in the chat: milestones, amounts, deadlines and review windows.
3. The client clicks **Accept and fund**. The full amount is locked in the contract.
4. Each milestone then ends in exactly one of these ways:

| What happens | Who acts | Result |
|---|---|---|
| Client approves | Client | Freelancer is paid |
| Client says nothing until the review window ends | Freelancer | Freelancer is paid |
| Nothing is delivered by the deadline | Client | Client is refunded, for that milestone only |
| Dispute, and the arbiter decides | Arbiter | Split as decided |
| Dispute, and both sides name the same split | Both | Split as agreed |
| Dispute, and the arbiter goes silent too | Either side | Split evenly |

Nobody needs a wallet extension. Signing up creates a testnet wallet, and people who already use Varial can link it.

## Verify it in five minutes

Open **On-chain proof** at `/judge`, or follow [JUDGES.md](JUDGES.md). Every transition has a transaction in [PROOF.md](PROOF.md).

## What is in this repo

| Folder | What it does |
|---|---|
| `backend/contracts/escrow` | The Soroban escrow contract (Rust) |
| `backend/api` | Accounts, wallets, listings, chat and offers (TypeScript, Postgres) |
| `frontend` | The website (Next.js) |
| `docs/INTEGRATION.md` | Every API endpoint |
| `frontend/brand.md` | The design rules |

## Run it

You need Node 22.12 or newer. The contract is already deployed, but to use your own you also need Rust and the Stellar CLI 30.

```bash
npm run setup

# Build and deploy your own escrow and test USDC, and write backend/api/.env
(cd backend/contracts && rustup target add wasm32v1-none && stellar contract build)
npm --prefix backend/api run setup:testnet

npm --prefix backend/api run dev     # API on http://localhost:4000
npm --prefix frontend run dev        # Site on http://localhost:3000
```

No database is needed locally: without `DATABASE_URL` the API keeps its own embedded Postgres in `backend/api/data`.

```bash
npm run check                        # contract tests, API tests, types, lint, build
npm --prefix backend/api run e2e     # the whole journey, live on testnet (API must be running)
```

## Safety properties

- **No admin.** The contract has no owner, pause or upgrade. Its token and arbiter window are fixed when it is deployed.
- **Money is conserved.** The contract always holds exactly the open milestones, plus any payment it is keeping for someone who could not receive it. Random sequences of actions test this.
- **One side can always finish.** The same test closes every milestone with everyone else silent.
- **A blocked receiver blocks nobody else.** If a transfer fails, that amount waits for its owner and the other side is still paid.
- **The server signs only what it built.** A built-in wallet signs a transaction only if this API prepared it for that wallet, and only if it is a single call to the escrow. Tests try 20 ways around this.

## Honest limits

- Testnet only, and unaudited. Do not use it with real money.
- The USDC is a test asset we issue. It is not Circle USDC.
- Built-in wallet keys are held by our server, encrypted with AES-256-GCM. Real money would need keys only the user holds, such as passkeys.
- The contract cannot start itself. Someone has to press Claim or Refund once a clock runs out.
- The arbiter is one account run by the Provabyte team.
- Payments are public on Stellar. Offer titles, chat and delivery links are not: only their fingerprints are on chain.
- Private proof of income is planned and not built.
