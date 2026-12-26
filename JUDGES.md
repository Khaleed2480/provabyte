# Five minute review

## 0. Try to steal it (1 minute)

Open `/steal`. 100 test USDC is locked in a live agreement. Press each **Try it**. You need no wallet or account.

- Expect **Refused** five times, with the live amount still at 100.
- The first two are real transactions sent from your browser. Open the link to see each one marked failed on the explorer.

## 1. Check the contract without trusting us (1 minute)

Open `/judge` and press **Read the contract now**. Your browser asks Stellar directly. You should see:

| Milestone | Status | Paid to the freelancer |
|---|---|---|
| 1 | Released | 10 of 10 |
| 2 | Released | 5 of 5 |
| 3 | Refunded | 0 of 5 |
| 4 | Released | 3 of 5 |
| 5 | Released | 4 of 5 |
| 6 | Disputed until 27 December, then Released | 0 of 2, then 1 of 2 |

The same check from a terminal, with the Stellar CLI:

```bash
stellar contract invoke --network testnet --send no \
  --source-account GDY3RTJZMHLVLRF7YWBRYOITPJB7V6MF34JBTNA6SXMEPAAVEZX4GQT3 \
  --id CAFOO3NYNWQCS3AM75PEPFEIQI2TL5WBLPMS7FW6OUMS6OFKEUOVFIM6 \
  -- get --id 1
```

## 2. Use it (3 minutes)

To run it yourself, use `npm run demo` (Node 22.12 or newer, nothing else) and open http://localhost:3000. Your copy gets its own escrow and test money. `/judge` and `/steal` still show the published contract.

Use two browsers, or one normal and one private window. No extension is needed. Join with a passkey, or choose email and password if you prefer.

1. Window B: sign up with **Hire talent**. On the wallet page, press **Add 100 test USDC**, then **Post a job**. It costs 5 of your 10 free Bytes.
2. Window A: sign up with **Find work**, open the job and apply with a price. The cost in Bytes is on the button.
3. Window B: open the job and press **Hire**.
4. Window A: open Messages, then **Create an offer**. The job and price are already filled in. Pick **Minutes** and a review window of 1 to see the silence clock.
5. Window B: press **Accept and fund**.
6. Window A: open the agreement and submit a delivery. Then do nothing in window B.
7. After one minute, window A can press **Claim payment**. The client never had to answer.

Short on time? Apply to any job marked **Example**. The Bytes leave and come straight back, and the Bytes page shows both lines.

Joined with a passkey? On the wallet page, **Add another device** shows a code to scan with your phone. This needs the deployed site, because a phone cannot open `localhost`.

## 3. Run the tests (1 minute, after installing)

```bash
npm run setup && npm run check
```

Expect 23 contract tests, 85 API tests and 23 website tests to pass, then a clean type check, lint and build.

## Where to look in the code

- `backend/contracts/escrow/src/lib.rs`: the whole contract. `close` is the only way a milestone can end.
- `backend/contracts/escrow/src/test_invariant.rs`: the money and liveness test.
- `frontend/src/lib/passkey.ts`: what a passkey is asked to approve, and what the browser refuses first.
- `frontend/src/lib/devices.ts` and `backend/api/src/wallet/devices.ts`: how a second device joins, and how a lost one is removed.
- `backend/api/src/bytes/ledger.ts`: how Bytes are spent, bought and returned.
- `backend/api/src/jobs/safety.ts`: the scam wording that is refused.
- `backend/api/src/stellar/guard.ts`: what the server refuses to sign for email accounts.
