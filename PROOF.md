# Proof

Everything here is on Stellar testnet. The same data is in `frontend/src/data` and on the `/judge` page.

## Deployed

| What | Address |
|---|---|
| Escrow contract | [`CAFOO3NYNWQCS3AM75PEPFEIQI2TL5WBLPMS7FW6OUMS6OFKEUOVFIM6`](https://stellar.expert/explorer/testnet/contract/CAFOO3NYNWQCS3AM75PEPFEIQI2TL5WBLPMS7FW6OUMS6OFKEUOVFIM6) |
| Test USDC contract | [`CDSITRIXNMFSYHYMW4AGWNLDOZSB2QQI3UZFYV7U26BWGXSB5H26PNXP`](https://stellar.expert/explorer/testnet/contract/CDSITRIXNMFSYHYMW4AGWNLDOZSB2QQI3UZFYV7U26BWGXSB5H26PNXP) |
| Test USDC issuer | [`GDY3RTJZMHLVLRF7YWBRYOITPJB7V6MF34JBTNA6SXMEPAAVEZX4GQT3`](https://stellar.expert/explorer/testnet/account/GDY3RTJZMHLVLRF7YWBRYOITPJB7V6MF34JBTNA6SXMEPAAVEZX4GQT3) |

The WASM hash is `123d098c511a1485e3ff3ed5996121d93e3f0e76076dab1c20915b2d28747ad3`. It was built with Rust 1.97.1 and Stellar CLI 30.1.0. To compare, run `stellar contract build` in `backend/contracts`.

## One agreement, every ending

Agreement #1, run by `npm --prefix backend/api run e2e` on 25 December 2026:

| Step | Transaction |
|---|---|
| Offer created | [`5a40745bddc6`](https://stellar.expert/explorer/testnet/tx/5a40745bddc655b15420c6a69fab867d99c7e0223c687f50bc91d003e64e4bac) |
| Escrow funded with 32 USDC | [`2d7dd0f995bf`](https://stellar.expert/explorer/testnet/tx/2d7dd0f995bf087c0df5e0676441186baed91b79c0f60061ea27bc7772081992) |
| Milestone 1 delivered | [`bcb08d4b9d73`](https://stellar.expert/explorer/testnet/tx/bcb08d4b9d73ba3c3b71cf4673fded0430dfd57485cd1b2edc542388b078b0af) |
| Milestone 1 approved, 10 paid | [`a2af6b6a9472`](https://stellar.expert/explorer/testnet/tx/a2af6b6a9472c03c6884a7fd5714b2f3f5432051d24e1ae68daf3f1272498407) |
| Milestone 2 claimed after silence, 5 paid | [`2b20c2e56c43`](https://stellar.expert/explorer/testnet/tx/2b20c2e56c43bce230677e5c2aadec13d7378a648e7356672087cc4d73cd8bd8) |
| Milestone 3 refunded after a missed deadline, 5 returned | [`f20140bd4fbb`](https://stellar.expert/explorer/testnet/tx/f20140bd4fbb6214734ef7219d5ce2bd1ef06122544fa619b47f5d78b54f0935) |
| Milestone 4 disputed | [`72ed97e63342`](https://stellar.expert/explorer/testnet/tx/72ed97e633426222ad17c8f886b860483bfcb464070804b2fafba2f76937dea2) |
| Milestone 4 decided by the arbiter, 3 and 2 | [`ddef642ed626`](https://stellar.expert/explorer/testnet/tx/ddef642ed626e64f381cbd94e4f8ba728ae6c2cb219c5eba88304f8fe6407dca) |
| Milestone 5 split proposed | [`ab5c2f7c754d`](https://stellar.expert/explorer/testnet/tx/ab5c2f7c754dfdb6df541255a2d4fea2b4b2b1344ad88c79bccd8b6ab6381025) |
| Milestone 5 split accepted, 4 and 1 | [`1fd0284ba55a`](https://stellar.expert/explorer/testnet/tx/1fd0284ba55accb90e3bf5b79b8dd5d4261d6d7746671c9b4b1ea90bd603c4ed) |
| Milestone 6 disputed, arbiter left silent on purpose | [`9c817fd0e02c`](https://stellar.expert/explorer/testnet/tx/9c817fd0e02cdac3e9b4c8a27a33ebe0b066273b65808467a88fb9745a7be0ea) |
| Milestone 6 split evenly after the arbiter window | Not run yet. The window ends on 27 December 2026 |

The script also confirmed that these were refused: the freelancer funding for the client, a claim before the review window ended, and a refund of delivered work.

## What went wrong along the way

- **Storage rent.** The first deployment kept its data alive for as long as the network allows. Creating one agreement was quoted at 36 XLM, because the first caller also paid rent on the contract code. We changed it to a rolling 30 days and redeployed, which cut that quote to 4.8 XLM. The first contract was never used.
