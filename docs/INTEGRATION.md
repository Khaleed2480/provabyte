# API reference

The website calls `/api/...` on its own domain and Next.js forwards it to the backend (`API_ORIGIN`). That keeps the session cookie first-party, which Safari and Brave require.

- Amounts are strings such as `"12.5"`, except `startingPriceUsdc`, which is a number.
- Agreement times are unix seconds. Other times are ISO strings.
- Errors are always `{ "code": "...", "message": "..." }`, and the message is safe to show.
- "Session" means the login cookie is required.

## Accounts and wallets

| Endpoint | Access | Purpose |
|---|---|---|
| `POST /api/auth/email` | Public | Register or log in. `mode` is `register` or `login` |
| `POST /api/auth/passkey/options` | Public | `kind` is `register` or `login`. Returns `{ nonce, rpId, rpName }` |
| `POST /api/auth/passkey/register` | Public | `nonce`, `displayName`, `role`, `response`, and an optional `device` name. Creates the account and its wallet contract |
| `POST /api/auth/passkey/login` | Public | `nonce`, `response` |
| `GET /api/auth/google?role=client` | Public | Start Google sign-in |
| `GET /api/auth/google/callback` | Public | Finish Google sign-in and redirect to `/wallet` |
| `GET /api/auth/me` | Session | Current user, or 401 |
| `PATCH /api/auth/me` | Session | Change `displayName` or `role` |
| `POST /api/auth/logout` | Public | End the session |
| `GET /api/wallet/me` | Session | Addresses, live balances and any held payment. Finishes setup if it was interrupted |
| `POST /api/wallet/provision` | Session | Same result, for an explicit retry |
| `POST /api/wallet/faucet` | Session | 100 test USDC. Limited to 1,000 a day |
| `POST /api/wallet/mode` | Session | Switch between the built-in wallet (`managed` or `passkey`) and `varial` |
| `POST /api/wallet/send/prepare` | Session | `to`, `amount`. Prepares a USDC payment from the active wallet |
| `GET /api/wallet/devices` | Session | Devices on this passkey account, and the one asking to join, if any |
| `POST /api/wallet/devices/link` | Session | Start a link for a new device. Works once, for 15 minutes |
| `DELETE /api/wallet/devices/link` | Session | Cancel the link and refuse whoever asked |
| `POST /api/wallet/devices/approve/prepare` | Session | `credentialId`. Prepares the wallet change that lets the asking device in |
| `POST /api/wallet/devices/remove/prepare` | Session | `credentialId`. Prepares the wallet change that locks a device out |
| `POST /api/device-link/open` | Link token | `token`. Whose account it is, and whether the device is in yet |
| `POST /api/device-link/ask` | Link token | `token`, `nonce`, `label`, `response`. The new device asks to join |
| `POST /api/wallet/sign` | Session | Sign a transaction this API prepared for this wallet |

## Marketplace

| Endpoint | Access | Purpose |
|---|---|---|
| `GET /api/listings` | Public | `q`, `category`, `maxPrice`, `maxDays`, `sort` |
| `GET /api/listings/mine` | Session | Own listings, including paused |
| `GET /api/listings/:id` | Public | Paused listings are 404 for everyone but the owner |
| `POST /api/listings` | Freelancer | Publish |
| `PATCH`, `DELETE /api/listings/:id` | Owner | Edit, pause or delete |
| `GET /api/freelancers/:id` | Public | `{ profile }`, including listings |
| `PATCH /api/freelancers/me` | Session | Update own profile |

## Jobs

| Endpoint | Access | Purpose |
|---|---|---|
| `GET /api/jobs` | Public | Open jobs. `q`, `category`, `sort` (`newest` or `budget`) |
| `GET /api/jobs/mine` | Session | `{ posted, applied }` |
| `GET /api/jobs/:id` | Public | `{ job, proposals, myProposal }`. Only the owner sees proposals |
| `POST /api/jobs` | Session | `title`, `category`, `description`, `budgetUsdc`, `deliveryDays` |
| `PATCH /api/jobs/:id` | Owner | `status` is `open` or `closed`. Closing returns every applicant's Bytes. Opening again costs 5 |
| `POST /api/jobs/:id/proposals` | Session | `message`, `priceUsdc`, `deliveryDays` |
| `DELETE /api/jobs/:id/proposals/mine` | Session | Withdraw an application |
| `POST /api/proposals/:id/chat` | Job owner | Open a chat with an applicant |
| `POST /api/proposals/:id/hire` | Job owner | Hire, close the job and open the chat |

A job also has `applyCost` in Bytes, `closesAt`, and `sample`, which is true for our own examples. `GET /api/jobs/:id` adds `client`: `{ jobsPosted, hires, joinedAt }`. Text that asks for a fee, another app, or a seed phrase returns `UnsafeText`.

| Endpoint | Access | Purpose |
|---|---|---|
| `GET /api/jobs/:id/funds` | Public | `{ ready }`: whether the client's wallet holds the budget now |
| `POST /api/jobs/:id/report` | Session | `reason` (`fee`, `contact`, `free_work`, `fake`, `other`), `note`. Once per person |
| `GET /api/reports` | Arbiter | Jobs with open reports |
| `POST /api/reports/:id` | Arbiter | `verdict` is `remove` or `keep` |

## Bytes

Applying costs 2, 4, 6 or 8 Bytes by budget, and posting costs 5. Without enough, both return `NotEnoughBytes`. `GET /api/wallet/me` includes the balance as `bytes`.

| Endpoint | Access | Purpose |
|---|---|---|
| `GET /api/bytes` | Session | Balance, prices, packs and history |
| `POST /api/bytes/buy/prepare` | Session | `bytes` is 10, 20, 40 or 80. Prepares the USDC payment. The Bytes arrive when it succeeds |

## Chat and offers

| Endpoint | Access | Purpose |
|---|---|---|
| `POST /api/conversations` | Session | Open the chat for a listing. One per client and freelancer |
| `GET /api/conversations` | Session | Inbox with unread counts |
| `GET /api/conversations/:id` | Participant | People, listing and own role |
| `GET /api/conversations/:id/messages?after=seq` | Participant | Messages and transaction cards. Marks them read |
| `POST /api/conversations/:id/messages` | Participant | Send text |
| `POST /api/conversations/:id/offers/prepare` | Freelancer in the chat | Build the offer transaction |
| `GET /api/notifications` | Session | Unread count, waiting job applications, and clocks ending within a day |

The arbiter counts as a participant once a dispute has been opened in that conversation.

## Agreements

Every change on chain takes three calls: prepare, sign, submit.

1. `POST /api/agreements/prepare`, `POST /api/agreements/:id/actions/:action/prepare` or `POST /api/withdrawals/prepare` returns `{ xdr }`.
2. The active wallet signs it: `POST /api/wallet/sign`, or Varial in the browser.
3. `POST /api/transactions/submit` with `{ signedXdr }` returns `{ txHash, agreementId }`.

A passkey wallet signs a permission instead of a transaction. Prepare returns `{ id, auth, latestLedger }`, the browser checks and signs `auth`, and submit takes `{ id, signedAuth }`. The passkey signs a hash of the sign-in number, never the number itself, so a sign-in can never approve a payment.

Each device has its own rule in the wallet contract, and signs with its own `passkey.ruleId`. `passkey.devices` counts them, up to 5.

`GET /api/wallet/me` includes `passkey.backup`: `synced`, `not_synced`, `device_only`, or `null` until an older account signs in again. The device reports it, and the site warns when it is not `synced` and there is no second device.

| Action | Who | Extra fields |
|---|---|---|
| `fund` | Client | |
| `cancel` | Either party, before funding | |
| `submit` | Freelancer | `milestoneIndex`, `deliverableHash`, `note`, `link` |
| `approve` | Client | `milestoneIndex` |
| `dispute` | Either party | `milestoneIndex` |
| `claim-silence` | Freelancer | `milestoneIndex` |
| `refund` | Client | `milestoneIndex` |
| `agree-split` | Either party | `milestoneIndex`, `toFreelancer` |
| `resolve` | Arbiter | `milestoneIndex`, `toFreelancer` |
| `expire-dispute` | Either party | `milestoneIndex` |

Every action body also needs `address`, the wallet that will sign.

| Endpoint | Access | Purpose |
|---|---|---|
| `GET /api/agreements?address=G...` | Public | Agreements an address is part of |
| `GET /api/agreements/:id` | Public | One agreement. Titles and deliveries from a chat are hidden from outsiders |
| `GET /api/disputes` | Arbiter | Open disputes |
| `GET /api/network` | Public | Contract addresses, and whether Google sign-in is set up |

## Differences from the Step 1 and Step 2 specs

- `GET /api/freelancers/:id` returns the flat `{ profile }` the existing pages read, not the nested `{ freelancer }` in the spec.
- `startingPriceUsdc` is a number, as in `marketplace.ts`, not a string.
- `POST /api/listings` needs the freelancer role. Users can switch role on the wallet page.
