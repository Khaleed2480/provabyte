# Provabyte

Escrow you cannot be ghosted on.

Provabyte is a milestone escrow for freelancers and clients, built on Stellar testnet.
The money is held by a smart contract, and clocks, not goodwill, decide what happens when someone goes quiet.

## How it works

1. **Fund.** The client deposits the full amount. It is locked in the contract.
2. **Deliver.** The freelancer submits each milestone with a fingerprint of the file. A review clock starts.
3. **Get paid.** The client approves. If the client stays silent past the review window, the freelancer can still claim.

If nothing is delivered by the deadline, the client is refunded for that milestone. If the two sides disagree, a named arbiter decides.

## What makes it different

- **Silence clocks:** every stalemate ends without needing the silent party.
- **Private proof of income** (planned): a short proof a landlord can check without seeing the freelancer's wallet.

## Repo layout

| Folder | What is in it |
|---|---|
| `frontend/` | The website (Next.js, TypeScript) |
| `backend/` | The API the website talks to |
| `contracts/` | The Soroban smart contracts (Rust) |
| `docs/` | Notes and `INTEGRATION.md`, the agreement between frontend and backend |

## Run the frontend

    cd frontend
    npm install
    npm run dev

Open http://localhost:3000. Put the API address in `frontend/.env.local`:

    NEXT_PUBLIC_API_URL=http://localhost:4000

You need the Varial wallet (formerly Freighter) set to Testnet to act on an agreement.

## Status

- Frontend: home, new agreement, agreement page with milestone actions, my agreements.
- API and contracts: in progress.
- Testnet only. Unaudited. No real deposits.

Contract IDs and one transaction per step are listed in [PROOF.md](PROOF.md).