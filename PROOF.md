# Proof

Everything here is on Stellar testnet. The same data is in `frontend/src/data` and on the `/judge` page.

## Deployed

| What | Address |
|---|---|
| Escrow contract | [`CAFOO3NYNWQCS3AM75PEPFEIQI2TL5WBLPMS7FW6OUMS6OFKEUOVFIM6`](https://stellar.expert/explorer/testnet/contract/CAFOO3NYNWQCS3AM75PEPFEIQI2TL5WBLPMS7FW6OUMS6OFKEUOVFIM6) |
| Test USDC contract | [`CDSITRIXNMFSYHYMW4AGWNLDOZSB2QQI3UZFYV7U26BWGXSB5H26PNXP`](https://stellar.expert/explorer/testnet/contract/CDSITRIXNMFSYHYMW4AGWNLDOZSB2QQI3UZFYV7U26BWGXSB5H26PNXP) |
| Test USDC issuer | [`GDY3RTJZMHLVLRF7YWBRYOITPJB7V6MF34JBTNA6SXMEPAAVEZX4GQT3`](https://stellar.expert/explorer/testnet/account/GDY3RTJZMHLVLRF7YWBRYOITPJB7V6MF34JBTNA6SXMEPAAVEZX4GQT3) |

The WASM hash is `123d098c511a1485e3ff3ed5996121d93e3f0e76076dab1c20915b2d28747ad3`. It was built with Rust 1.97.1 and Stellar CLI 30.1.0. To compare, run `stellar contract build` in `contracts`.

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
| Milestone 6 split evenly two days later, on 27 December, 1 and 1 | [`a5f7976e0e3b`](https://stellar.expert/explorer/testnet/tx/a5f7976e0e3b614ea11c5a6356de8b806f12ae9d93f2557aebaa9899dae1626c) |

The script also confirmed that these were refused: the freelancer funding for the client, a claim before the review window ended, and a refund of delivered work.

## With passkey wallets

Agreement #11, run by `npm --prefix backend/api run e2e:passkey` on 26 December 2026. Both people are smart account contracts controlled by a passkey. A script stood in for the fingerprint reader, using the same signature format.

| Step | Transaction |
|---|---|
| Offer created | [`b3b08f98aa73`](https://stellar.expert/explorer/testnet/tx/b3b08f98aa73328f41878a96668c2096596346129e28f8f64693cfd838ce7307) |
| Escrow funded | [`81e0064cb992`](https://stellar.expert/explorer/testnet/tx/81e0064cb9927e48e639903b2734ec7e6d5fd60996253f9a2fb1605bfcac4283) |
| Work delivered | [`d36dafc19449`](https://stellar.expert/explorer/testnet/tx/d36dafc194499c431e93633d8f0dcd9185721ea2cf2586387c00dc8cb867e326) |
| Work approved and paid | [`b750650490e5`](https://stellar.expert/explorer/testnet/tx/b750650490e5d314f1ff7ed12c24241e54242391f61cdd952b29a6c3a938428b) |
| Freelancer sends 5 USDC out | [`2b3b96a00e5d`](https://stellar.expert/explorer/testnet/tx/2b3b96a00e5d39d2d5c183befc339883b9c6062c0a3097744af4c4e8869fd547) |

The script also confirmed that another person's passkey cannot fund for the client.

## A second device, and a lost one

Run by `npm --prefix backend/api run e2e:devices` on 26 December 2026, on wallet `CBFCCPDBI2ZMJ75RFK56VGHTKFFUAPCWVD5NJMDRLAZCBRXOTQ4UNZIQ`. A script stood in for both fingerprint readers.

| Step | Transaction |
|---|---|
| The phone lets the laptop in | [`cf2f8772eb2f`](https://stellar.expert/explorer/testnet/tx/cf2f8772eb2f8f278e0a971432ce9e260522e9e721d573efec512d7c44ef8d40) |
| The laptop pays 5 USDC on its own | [`c66507da0696`](https://stellar.expert/explorer/testnet/tx/c66507da0696f4880d957f504e2c8234b34b1d8fe92665301bb2127279ddfd4b) |
| The laptop removes the lost phone | [`ac31ecd65186`](https://stellar.expert/explorer/testnet/tx/ac31ecd65186179f989e6b52426645527fad8ed9a9996e5ca8b2da1a5d046972) |
| The laptop still pays | [`9fab09d0e24d`](https://stellar.expert/explorer/testnet/tx/9fab09d0e24d0c6c521c353e8c5894caad247b297180e7f9bb03137805763ec1) |

The script also confirmed that these were refused: the laptop signing in before approval, the laptop approving itself, and the removed phone paying, signing in or using its old session.

## Bytes paid on chain

Run by `npm --prefix backend/api run e2e:bytes` on 26 December 2026, from wallet `CCMT2EJRROR2WQRCOYDF2JTMZ3LIKLIF5737QHZGZVYKHKDUZ3QZXRYW`.

| Step | Transaction |
|---|---|
| 20 Bytes bought for 3 test USDC | [`7b3ada68c8a5`](https://stellar.expert/explorer/testnet/tx/7b3ada68c8a5163eac8da242f16232e1233e810585d9a06e3a9d26856b8eef0d) |

The script then checked the balance at each step: 10 free, 30 after buying, 26 after applying to a 300 USDC job, and 30 again when the client closed that job without hiring. Those last steps are in our database, not on chain.

## Attempts to steal

Agreement #12 holds 100 test USDC, [`6cc8e03e234f`](https://stellar.expert/explorer/testnet/tx/6cc8e03e234ff52b80acf4475c15e11a6c2ff614286c4478c22d028eb8d0dd53). The `/steal` page lets anyone attack it. Two of our own attempts, both recorded by the network as failed:

| Attempt | Failed transaction |
|---|---|
| A stranger moves the USDC out of the escrow | [`a247173599bc`](https://stellar.expert/explorer/testnet/tx/a247173599bcf0f1312c7089e846e4b5e08f189724248fa18ad75931f2eed4f5) |
| A stranger forges the client's approval | [`c2fbaca3d597`](https://stellar.expert/explorer/testnet/tx/c2fbaca3d597d6002fc89f65db7086911a75de0ae53f5086e3a6d7e0661ece64) |

The three insider attempts (claim early, refund early, settle without a dispute) are dry runs against the live contract, so they have no transaction.

## What went wrong along the way

- **The first passkey payment into escrow was refused.** The wallet contract wants one rule for each step, and funding has two: the call and the deposit inside it. We sent one. The wallet blocked it until we fixed that.
- **Two keys in one rule would lock people out.** In this wallet contract every signer in a rule must approve, so adding a second phone to the first rule would make each payment need both. Each device gets a rule of its own instead.

- **Storage rent.** The first deployment kept its data alive for as long as the network allows. Creating one agreement was quoted at 36 XLM, because the first caller also paid rent on the contract code. We changed it to a rolling 30 days and redeployed, which cut that quote to 4.8 XLM. The first contract was never used.
