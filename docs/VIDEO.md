# Demo video script

Length: about 3 minutes. Show the site, not slides. Every claim on screen is something the viewer can repeat.

## Before recording

- [ ] Use the hosted site, not `localhost`. The phone scene needs it.
- [ ] Browser at 1920 x 1080, zoom 100%, bookmarks and notifications hidden.
- [ ] Two windows side by side: **Client** (left) and **Freelancer** (right, private window). Join both beforehand, except where the script says to join live.
- [ ] Client wallet has 100 test USDC. Both have at least 5 Bytes.
- [ ] A real phone, charged, for the fingerprint and the second device. Film it or mirror its screen.
- [ ] Prepare one agreement with a 1 minute review window that is already delivered, so the silence scene needs no waiting.
- [ ] Do one full rehearsal. Testnet takes about 5 seconds per action: cut the waiting, never the result.
- [ ] Hide `.env` files, terminals with secrets and email addresses.

## The script

| Time | On screen | Say |
|---|---|---|
| 0:00 | Home page, the seal spinning, the word "ghosted" breaking up | "You finish the work. The client disappears. On most escrows, your money is stuck with them. Provabyte is escrow you cannot be ghosted on." |
| 0:12 | Get started, fingerprint on the phone, the wallet appears | "I join with my fingerprint. No password, no seed phrase, no extension. That passkey is my Stellar wallet, and Provabyte pays the network fee." |
| 0:25 | Wallet: **Add 100 test USDC** | "This runs on Stellar testnet with test money." |
| 0:30 | Client: **Post a job**, the 5 Bytes note, then the job page | "Posting costs 5 Bytes, and applying costs a few too, so spam and fake jobs are not free." |
| 0:40 | Bytes page: buy 20 for 3 USDC, then the history with the transaction | "You get 10 free every month and can buy more with USDC, paid on chain." |
| 0:48 | Freelancer: type "contact me on Telegram", it is refused. Fix it and apply | "Scam moves are refused. The job also shows whether the client really holds the budget, read live from Stellar." |
| 1:00 | Client: **Hire**, the chat opens. Freelancer: **Create an offer** with two milestones | "I hire, and we agree milestones in the chat. Each one has two clocks: one to deliver, one to review." |
| 1:12 | Client: **Accept and fund**, fingerprint, "Funded" | "One fingerprint locks the full amount in a Soroban contract. Neither side can take it back early." |
| 1:22 | Freelancer delivers. Client approves. Stamp: **Paid** | "I deliver, the client approves, I am paid in seconds." |
| 1:32 | The prepared agreement: the review clock hits zero, **Claim payment**, stamp | "Now the important part. This client went silent. The clock ran out, so I claim my pay. Nobody had to answer." |
| 1:45 | Home page, "Who goes silent?", click through all four tabs | "It works both ways. A freelancer who vanishes means a refund. A dispute goes to an arbiter, and if even the arbiter goes silent, the money is split." |
| 2:00 | `/steal`: press the first two attacks, **Refused**, open the failed transaction | "Do not trust us. 100 USDC is locked here right now. Try to steal it. These are real transactions, and the network refuses them." |
| 2:18 | Wallet, **Add another device**: scan with the phone, matching codes, approve, then **Remove** | "Lost your phone? Add a second device, compare the code, approve. A lost one can be removed, and the contract stops accepting it." |
| 2:35 | `/judge`: **Read the contract now**, then the list of transactions | "Every ending has a transaction you can check. Your browser reads the contract directly, without our server." |
| 2:45 | Terminal: `npm run check` finishing, all green | "The contract has no admin, no pause and no upgrade. The code you see builds to exactly what is deployed." |
| 2:53 | Home page and the site address | "Provabyte. Escrow you cannot be ghosted on." |

## Did we miss anything?

Tick each one while watching the final cut.

**The product**
- [ ] The problem in the first 12 seconds
- [ ] Joining with a fingerprint, no seed phrase
- [ ] Test USDC, and saying it is testnet
- [ ] Posting a job, and applying
- [ ] Bytes: cost, buying with USDC, how they come back
- [ ] Scam checks: refused text, budget in wallet, report button
- [ ] Hire, chat, offer with milestones
- [ ] Funding, delivery, approval, payment
- [ ] **Paid after silence** (the main idea, give it the most calm)
- [ ] Refund after a missed deadline
- [ ] Dispute, arbiter, and the silent arbiter
- [ ] Trying to steal it, with a failed transaction open on the explorer
- [ ] Second device, and removing a lost one

**For the judges**
- [ ] The word Soroban, and the contract address visible once
- [ ] At least one real transaction opened on the explorer
- [ ] The live site address and the GitHub address, readable for 3 seconds
- [ ] The tests passing

**Honesty**
- [ ] We say testnet and unaudited, in words or on screen
- [ ] Example jobs are visibly marked **Example**
- [ ] No claim that it is "unhackable"
- [ ] Private proof of income is not shown, because it is not built

**Quality**
- [ ] Captions, because many people watch without sound
- [ ] Text readable on a phone screen
- [ ] No secret, email address or private tab visible

If it runs long, cut the second device scene first, then the Bytes purchase. Never cut the silence scene or the steal scene.
