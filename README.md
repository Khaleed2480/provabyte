# Provabyte

**Escrow you cannot be ghosted on.**

Provabyte is a freelance marketplace on Stellar testnet. Every milestone is a promise with two clocks: one for delivery and one for review. The money sits in a Soroban contract, and the clocks decide what happens when someone goes quiet.

Most escrow holds the money until the client approves. If the client disappears, so does the payment. Here, every stalemate ends without the silent person.

**Who it is for:** freelancers who deliver and then hear nothing, and clients who pay and then hear nothing. Mostly people working across borders, who cannot chase each other in court over a few hundred dollars.

**Live on Stellar testnet.** Escrow contract: [`CAFOO3NYNWQCS3AM75PEPFEIQI2TL5WBLPMS7FW6OUMS6OFKEUOVFIM6`](https://stellar.expert/explorer/testnet/contract/CAFOO3NYNWQCS3AM75PEPFEIQI2TL5WBLPMS7FW6OUMS6OFKEUOVFIM6). [A freelancer paid after the client went silent](https://stellar.expert/explorer/testnet/tx/2b20c2e56c43bce230677e5c2aadec13d7378a648e7356672087cc4d73cd8bd8). Every other ending is in [PROOF.md](PROOF.md).

**From the 2026 toolbox:** passkey wallets are OpenZeppelin smart accounts (v0.8), used through Smart Account Kit.

## How a job runs

1. A client posts a job. Freelancers apply with a price, and the client hires one. Both cost a few Bytes, so spam is not free. Or a client finds a published service and opens a chat.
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

Nobody needs a wallet extension, a password or a seed phrase. You join with a fingerprint, face or screen lock, and that passkey is your wallet. Email also works, and people who already use Varial can link it.

## Bytes: why spam does not pay

Bytes work like Connects on Upwork. Applying costs 2 to 8, depending on the budget. Posting a job costs 5, and so does opening a closed one again. Everyone gets 10 free a month and can buy more for 0.15 test USDC each, paid on chain.

The clock idea applies here too: **a client who goes silent cannot keep your Bytes.**

| What happens | Applicants | Client |
|---|---|---|
| Client hires someone | Spent | 5 returned |
| Client closes the job without hiring | Returned | Spent |
| Client goes silent for 14 days | Returned, and the job closes itself | Spent |
| We remove the job as a scam | Returned | Spent |

Other scam checks: a job shows whether the client's wallet holds the budget right now, read from Stellar. Posts and applications that ask people to pay a fee, move to another app or share a seed phrase are refused. Anyone signed in can report a job, and a person decides.

The 20 example jobs are ours and say so. Applying to one returns the Bytes at once. Set `SAMPLE_JOBS=off` to remove them.

## Verify it in five minutes

Open `/steal` and try to take 100 test USDC out of a live agreement, with no wallet. Then open **On-chain proof** at `/judge`, or follow [JUDGES.md](JUDGES.md). Every transition has a transaction in [PROOF.md](PROOF.md).

## What is in this repo

| Folder | What it does |
|---|---|
| `backend/contracts/escrow` | The Soroban escrow contract (Rust) |
| `backend/api` | Accounts, wallets, jobs, listings, chat and offers (TypeScript, Postgres) |
| `frontend` | The website (Next.js) |
| `scripts/demo.mjs` | The one command demo |
| `docs/INTEGRATION.md` | Every API endpoint |
| `docs/VIDEO.md` | Demo video: scenes, words and what is real in it |
| `frontend/brand.md` | The design rules |

## How to run

You need [Node 22.12 or newer](https://nodejs.org). Nothing else: no Rust, no database, no accounts and no keys.

```bash
npm run demo
```

Then open http://localhost:3000. The first start takes a few minutes, most of it installing packages. The command makes its own test money and its own escrow on Stellar testnet, from the same contract code we published, then starts the API and the website. Press Ctrl+C to stop.

**Environment variables.** None are needed. The command writes `backend/api/.env` and `frontend/.env.local` for you. [`backend/api/.env.example`](backend/api/.env.example) explains each one. Google sign-in is optional and stays off without its two keys.

### Tests

The contract tests need Rust. The rest need only Node.

```bash
npm run setup                        # install packages, if you have not run the demo
npm run check                        # contract, API and website tests, types, lint, build
npm --prefix backend/api run e2e     # the whole journey, live on testnet (API must be running)
npm --prefix backend/api run e2e:passkey   # the same with passkey wallets
npm --prefix backend/api run e2e:devices   # add a second device, then lock out a lost one
npm --prefix backend/api run e2e:bytes     # buy Bytes, spend them, get them back
npm --prefix backend/api run vault   # lock the money behind /steal (needed once per escrow)
```

### Deploy your own from source

This also needs the Stellar CLI 30. It replaces the published addresses in `frontend/src/data`.

```bash
(cd backend/contracts && rustup target add wasm32v1-none && stellar contract build)
npm --prefix backend/api run setup:testnet
npm --prefix backend/api run dev     # API on http://localhost:4000
npm --prefix frontend run dev        # Site on http://localhost:3000
```

## Safety properties

- **No admin.** The contract has no owner, pause or upgrade. Its token and arbiter window are fixed when it is deployed.
- **Money is conserved.** The contract always holds exactly the open milestones, plus any payment it is keeping for someone who could not receive it. Random sequences of actions test this.
- **One side can always finish.** The same test closes every milestone with everyone else silent.
- **A blocked receiver blocks nobody else.** If a transfer fails, that amount waits for its owner and the other side is still paid.
- **We cannot spend from a passkey wallet.** It is a smart account contract that checks the passkey itself. Our server only pays the network fee.
- **The browser checks before the passkey prompt opens.** If the API swaps the amount, the receiver or the action, nothing is signed. Tests try 10 swaps.
- **Only your own device can let another one in.** A new device makes its own key, and a device that already controls the wallet approves it on chain. Both screens work out the same code from that key, so our server cannot swap it. A lost device can be removed from any other one, and the wallet contract then refuses its key.
- **The server signs only what it built.** For email accounts, it signs a transaction only if this API prepared it for that wallet, and only if it is one call to the escrow or a payment the owner asked for. Tests try more than 20 ways around this.

## Honest limits

- Testnet only, and unaudited. Do not use it with real money.
- The USDC is a test asset we issue. It is not Circle USDC.
- Email accounts have their wallet key on our server, encrypted with AES-256-GCM. Passkey accounts do not.
- Passkey wallets use OpenZeppelin smart account contracts. Our use of them, and the Smart Account Kit library, are unaudited.
- A passkey belongs to one site address and is backed up only by the user's own device or browser account. At every sign up and sign in we warn people whose passkey has no backup and no second device. Someone who loses every device, with no backup, cannot get the account back.
- Any device on an account has full control, including removing the others. If a phone is stolen unlocked, remove it from another device quickly.
- The site's own code asks for the passkey, so a hacked website could still mislead a user.
- The contract cannot start itself. Someone has to press Claim or Refund once a clock runs out.
- The arbiter is one account run by the Provabyte team.
- The contract cannot judge work. A freelancer could deliver an empty file and be paid if the client never looks, so clients must check before the review time ends.
- Anyone can write an offer straight to the contract and name any arbiter. The website warns the client before funding when the arbiter is not ours or the review is under a day.
- Payments are public on Stellar. Offer titles, chat and delivery links are not: only their fingerprints are on chain.
- Bytes are account credits kept in our database, not a token. Only the purchase is on chain.
- New accounts start with 10 free Bytes, so someone who makes many accounts still gets some free applications. Sign-ups are limited per address, which slows this but does not stop it.
- The text check catches common scam wording in English only, and does not read the chat.
- On testnet anyone can get free USDC, so "Budget in wallet" proves less than it would with real money.
- Private proof of income is planned and not built.

## License

[MIT](LICENSE)
