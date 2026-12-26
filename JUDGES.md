# Five minute review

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

Use two browsers, or one normal and one private window. No extension is needed.

1. Window A: sign up with **Offer services** and publish a service.
2. Window B: sign up with **Hire talent**. On the wallet page, press **Add 100 test USDC**.
3. Window B: open the service and start a chat.
4. Window A: open Messages, then **Create an offer**. Pick **Minutes** and a review window of 1 to see the silence clock.
5. Window B: press **Accept and fund**.
6. Window A: open the agreement and submit a delivery. Then do nothing in window B.
7. After one minute, window A can press **Claim payment**. The client never had to answer.

## 3. Run the tests (1 minute, after installing)

```bash
npm run setup && npm run check
```

Expect 20 contract tests and 37 API tests to pass, then a clean type check, lint and build.

## Where to look in the code

- `backend/contracts/escrow/src/lib.rs`: the whole contract. `close` is the only way a milestone can end.
- `backend/contracts/escrow/src/test_invariant.rs`: the money and liveness test.
- `backend/api/src/stellar/guard.ts`: what a built-in wallet refuses to sign.
