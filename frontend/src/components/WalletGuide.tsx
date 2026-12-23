export default function WalletGuide() {
  return (
    <section className="card guide" id="get-started">
      <div className="card-title">
        <h3>New to wallets? Start here</h3>
        <span className="chip chip-fuse">About 2 minutes</span>
      </div>
      <ol className="guide-steps">
        <li>
          <b>Install Varial.</b> It is a free browser extension for Stellar (it was called Freighter until late 2026), for
          desktop browsers like Chrome or Firefox.{" "}
          <a href="https://varialwallet.com" target="_blank" rel="noreferrer">
            Get Varial
          </a>
        </li>
        <li>
          <b>Switch it to Testnet.</b> Click your account name at the top left, open settings, choose Network, then Test Net.
          Nothing on this site uses real money.
        </li>
        <li>
          <b>Add free test coins.</b> Varial offers a free Friendbot top-up for testnet accounts, which covers the network fees.
        </li>
        <li>
          <b>Make three accounts.</b> One agreement needs a freelancer, a client and an arbiter. Create extra accounts in
          Varial and switch between them.
        </li>
      </ol>
      <p className="hash">Only looking around? You can open an agreement link without a wallet. A wallet is needed to act on one.</p>
    </section>
  );
}