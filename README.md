<div align="center">

# Provabyte

### Escrow you cannot be ghosted on.

A freelance marketplace on Stellar where your fingerprint is your wallet,<br>
and a clock pays you when the other side goes silent.

[![Tests](https://img.shields.io/badge/tests-136%20passing-0d0d0c)](#run-the-tests)
[![Network](https://img.shields.io/badge/Stellar-testnet-0d0d0c)](https://stellar.expert/explorer/testnet/contract/CAFOO3NYNWQCS3AM75PEPFEIQI2TL5WBLPMS7FW6OUMS6OFKEUOVFIM6)
[![License](https://img.shields.io/badge/license-MIT-0d0d0c)](LICENSE)

![The Provabyte home page: Escrow you cannot be ghosted on](media/home.jpg)

</div>

| | |
|---|---|
| **Watch the demo** | [Five minutes and forty seconds on YouTube](https://youtu.be/TI_lqwYxsfI), with captions |
| **Website** | [provabyte.vercel.app](https://provabyte.vercel.app). Live on Stellar testnet, with test coins. To run it yourself, use the command below. |
| **Run all of it** | `npm run demo`. Needs only Node 22.12 or newer. |
| **Review it in five minutes** | [JUDGES.md](JUDGES.md) |
| **Every transaction** | [PROOF.md](PROOF.md) |
| **Escrow contract** | [`CAFOO3NY…OVFIM6`](https://stellar.expert/explorer/testnet/contract/CAFOO3NYNWQCS3AM75PEPFEIQI2TL5WBLPMS7FW6OUMS6OFKEUOVFIM6) on Stellar testnet |
| **The main idea, on chain** | [A freelancer paid after the client went silent](https://stellar.expert/explorer/testnet/tx/2b20c2e56c43bce230677e5c2aadec13d7378a648e7356672087cc4d73cd8bd8) |

## The problem

You finish the work and send it. Then the client disappears.

- **Most escrow waits for an approval.** If the client never answers, the money never moves.
- **Clients get ghosted too.** They pay a deposit and the work never comes.
- **Chasing someone in another country costs more than the job.** So people give up.
- **Web3 made it harder.** Before you can be paid, you must install a wallet and guard twelve secret words.

## The solution

**1. You are the signature.** Join with your fingerprint or your face. That one touch makes your own Stellar wallet, and the same touch approves every payment. There is no extension, password or seed phrase, and we pay the network fees.

**2. The money is locked before the work starts.** The client funds every milestone up front, in a Soroban contract. They cannot pull it back early, the freelancer cannot take it early, and there is no admin key, so neither can we.

**3. Silence has a deadline.** Each milestone has two clocks, one to deliver and one to review. When a clock runs out, the person who kept their word can finish alone.

| | |
|---|---|
| ![You are the signature](media/signature.jpg) | ![One look locks 50 USDC](media/fund.jpg) |
| **Your fingerprint is the wallet** | **One look locks the money** |
| ![The client has not answered and the clock is running](media/silence.jpg) | ![Five attacks, five refusals](media/steal.jpg) |
| **The client goes silent, the clock does not** | **Anyone can try to steal 100 test USDC** |

<sub>These frames come from our demo video. The app screens are real. The phones around them are drawn.</sub>

## How a job runs

```mermaid
flowchart LR
  A[Client posts a job] --> B[Freelancer applies]
  B --> C[They agree milestones in chat]
  C --> D[Client locks the full amount]
  D --> E{Delivered in time?}
  E -->|No| R[Client takes a refund]
  E -->|Yes| F{Client answers?}
  F -->|Approves| P[Freelancer is paid]
  F -->|Goes silent| Q[Freelancer claims the pay]
  F -->|Disputes| G{Arbiter answers?}
  G -->|Yes| S[Split as decided]
  G -->|Goes silent too| H[Either side splits it evenly]
```

Every path ends. No path needs the person who went missing.

## Your fingerprint is your wallet

| | Usual Web3 wallet | Provabyte |
|---|---|---|
| To start | Install an extension, write down 12 words | Type your name, touch the sensor |
| To sign | Click through a pop-up | Fingerprint, face or screen lock |
| What a thief can trick out of you | The 12 words | There are no words to give |
| On a fake copy of the site | You can still type your words in | The passkey does not work there |
| Network fees | You buy XLM first | We pay them |
| If you lose your phone | Find the 12 words | Sign in on your second device and remove the phone |

Your fingerprint never leaves your phone. It unlocks a passkey, and your wallet is a smart contract on Stellar that checks that passkey itself. Our server cannot sign for it. The wallets are OpenZeppelin smart accounts, used through Smart Account Kit.

**Ways to sign in**

| Way | Who holds the wallet key |
|---|---|
| **Fingerprint, face or screen lock** (recommended) | You, on your own device |
| Google | We do, encrypted. It is the easy way in for people new to crypto |
| Email and password | We do, encrypted |
| Varial, for people who already use it | You, in the extension |

To add a second device, scan a code. Both screens show the same short code, so you know the phone is yours before you approve it.

## How money gets in

| Way | Status |
|---|---|
| One tap adds 100 test USDC | Works today |
| Someone sends our test USDC to your address from another Stellar wallet | Works today |
| Real USDC, sent to the same kind of address | When we move to mainnet |
| Top up in local money, through Stellar's cash in partners | Planned |

## Check it yourself

You do not have to trust us. No wallet or account is needed for the first two.

1. **Try to steal it.** Open `/steal`. There is 100 test USDC in a live agreement, with five ways to attack it. All five are refused by the contract.
2. **Read the contract.** Open `/judge` and press **Read the contract now**. Your browser asks Stellar directly, without our server.
3. **Run a whole job.** Follow [JUDGES.md](JUDGES.md) with a one minute clock and claim your pay from a silent client.

| Claim | Proof |
|---|---|
| A silent client cannot block payment | [Claimed after silence](https://stellar.expert/explorer/testnet/tx/2b20c2e56c43bce230677e5c2aadec13d7378a648e7356672087cc4d73cd8bd8) |
| A missed deadline refunds the client | [Refunded](https://stellar.expert/explorer/testnet/tx/f20140bd4fbb6214734ef7219d5ce2bd1ef06122544fa619b47f5d78b54f0935) |
| An arbiter can split a dispute | [Split 3 and 2](https://stellar.expert/explorer/testnet/tx/ddef642ed626e64f381cbd94e4f8ba728ae6c2cb219c5eba88304f8fe6407dca) |
| A passkey wallet can fund an escrow | [Funded](https://stellar.expert/explorer/testnet/tx/81e0064cb9927e48e639903b2734ec7e6d5fd60996253f9a2fb1605bfcac4283) |
| A lost phone can be removed | [Removed](https://stellar.expert/explorer/testnet/tx/ac31ecd65186179f989e6b52426645527fad8ed9a9996e5ca8b2da1a5d046972) |
| A silent arbiter cannot block it either | [Split evenly after two days](https://stellar.expert/explorer/testnet/tx/a5f7976e0e3b614ea11c5a6356de8b806f12ae9d93f2557aebaa9899dae1626c) |

## Built for the judging criteria

| Criterion | What to look at |
|---|---|
| **Working product, 30** | One command runs it all. Every ending has a [real transaction](PROOF.md) |
| **Innovation, 25** | Silence is an outcome, not a deadlock, even when the arbiter is the one who vanishes. A fingerprint is the wallet |
| **Market fit, 25** | A full marketplace, not only a contract: jobs, profiles, chat, offers, scam checks and spam control |
| **Code quality, 20** | 136 tests, a small contract with no admin, and strict TypeScript |

## Bytes: why spam does not pay

Bytes work like Connects on Upwork. Applying costs 2 to 8, and posting a job costs 5. Everyone gets 10 free a month and can buy more for 0.15 test USDC each, paid on chain. The clock idea applies here too: **a client who goes silent cannot keep your Bytes.**

| What happens | Applicants | Client |
|---|---|---|
| Client hires someone | Spent | 5 returned |
| Client closes the job without hiring | Returned | Spent |
| Client goes silent for 14 days | Returned, and the job closes itself | Spent |
| We remove the job as a scam | Returned | Spent |

Each job also shows whether the client's wallet holds the budget right now, read from Stellar. Posts and applications that ask for a fee, a seed phrase or a move to another app are refused.

## How it is built

```mermaid
flowchart LR
  U["Your phone or laptop<br/>holds the passkey"] -->|approves| W["Website<br/>Next.js"]
  W --> A["API: Fastify and Postgres<br/>jobs, chat, offers"]
  subgraph chain ["Stellar testnet"]
    X["Your wallet contract<br/>checks your passkey"] --> E["Escrow contract<br/>milestones and clocks"]
    E --> T["Test USDC"]
  end
  A -->|pays the network fee| X
  W -->|reads directly| E
```

| Folder | What it does |
|---|---|
| [`contracts/escrow`](contracts/escrow/src/lib.rs) | The Soroban escrow contract (Rust) |
| [`backend/api`](backend/api) | Accounts, wallets, jobs, chat and offers (TypeScript, Postgres) |
| [`frontend`](frontend) | The website (Next.js) |
| [`scripts/demo.mjs`](scripts/demo.mjs) | The one command demo |

**What keeps the money safe**

- **No admin.** The contract has no owner, pause or upgrade.
- **Money is conserved.** Random sequences of actions test that the contract always holds exactly what is owed.
- **One side can always finish.** The same test closes every milestone with everyone else silent.
- **Your browser checks before you approve.** If our API swaps the amount, the receiver or the action, nothing is signed. Tests try 10 swaps.
- **The server signs only what it built.** For Google and email accounts, tests try more than 20 ways around this.

## Run it

You need [Node 22.12 or newer](https://nodejs.org). Nothing else: no Rust, no database, no accounts and no keys.

```bash
git clone https://github.com/Khaleed2480/provabyte && cd provabyte
npm run demo
```

Then open http://localhost:3000. The first start takes a few minutes, most of it installing packages. It makes its own test money and its own escrow on Stellar testnet, from the same contract code we published. Press Ctrl+C to stop.

No environment variables are needed. The command writes them for you, and [`backend/api/.env.example`](backend/api/.env.example) explains each one. Google sign in stays off until you add its two keys.

### Run the tests

The contract tests need Rust. The rest need only Node.

```bash
npm run setup    # install packages, if you have not run the demo
npm run check    # 23 contract, 90 API and 23 website tests, then types, lint and build
```

<details>
<summary><b>Live testnet tests, and deploying your own contract</b></summary>

With the API running:

```bash
npm --prefix backend/api run e2e           # the whole journey
npm --prefix backend/api run e2e:passkey   # the same with passkey wallets
npm --prefix backend/api run e2e:devices   # add a second device, then lock out a lost one
npm --prefix backend/api run e2e:bytes     # buy Bytes, spend them, get them back
npm --prefix backend/api run vault         # lock the money behind /steal, once per escrow
```

Deploying from source also needs the Stellar CLI 30. It replaces the published addresses in `frontend/src/data`.

```bash
(cd contracts && rustup target add wasm32v1-none && stellar contract build)
npm --prefix backend/api run setup:testnet
npm --prefix backend/api run dev     # API on http://localhost:4000
npm --prefix frontend run dev        # Site on http://localhost:3000
```

</details>

## What comes next

1. An independent security audit, then mainnet with real USDC.
2. Top ups and cash out in local money.
3. A panel of arbiters in place of one.
4. Private proof of income: show a landlord or a bank what you earned, without showing who paid you.

## Limits today

**Money and network**
- Testnet only, and not audited yet. Do not use it with real money.
- The USDC is a test asset we issue. It is not Circle USDC.
- Payments are public on Stellar. Offer titles, chat and delivery links are not.

**Accounts**
- A passkey belongs to one site address. Someone who loses every device, with no backup, cannot get the account back. We warn people about this at sign up and sign in.
- Any device on an account has full control. If a phone is stolen unlocked, remove it from another device quickly.
- Google and email accounts trust our server with their key, encrypted with AES-256-GCM. Passkey accounts do not.
- A hacked website could still mislead someone into approving the wrong thing.

**Work and disputes**
- The contract cannot judge work. If a client never looks, an empty file would be paid, so clients must check before the review time ends.
- The contract cannot start itself. Someone has to press Claim or Refund once a clock runs out.
- Today the arbiter is one account run by our team. The site warns the client when an offer names a different one.

**Spam and scams**
- Bytes are account credits in our database, not a token. Only buying them is on chain.
- New accounts get 10 free Bytes, so many accounts mean some free applications. Limits on sign ups slow this down.
- The scam wording check covers English only, and does not read the chat.
- Test USDC is free, so "Budget in wallet" proves less here than it will with real money.

The 20 example jobs are ours and say so. Applying to one returns the Bytes at once. Set `SAMPLE_JOBS=off` to remove them.

## License

[MIT](LICENSE)
