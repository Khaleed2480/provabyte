import Link from "next/link";
import Faq from "@/components/Faq";
import FlowDemo from "@/components/FlowDemo";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <main className="shell shell-wide">
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden="true" />
          Provabyte
        </Link>
        <nav className="nav">
          <Link href="/agreements">My agreements</Link>
          <Link href="/agreements/new">New agreement</Link>
          <a href="#get-started">Get started</a>
        </nav>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <h1>Escrow you cannot be ghosted on.</h1>
          <p className="lede">
            A client and a freelancer agree on milestones. The money sits in a contract, and clocks, not goodwill, decide what
            happens next.
          </p>
          <p>
            <Link href="/agreements/new" className="btn">
              Create an agreement
            </Link>
            <a href="#get-started" className="btn ghost">
              How to get a wallet
            </a>
          </p>
          <p className="hero-note">Runs on Stellar testnet. No real money, and not yet audited.</p>
        </div>
        <FlowDemo />
      </section>

      <section className="clause">
        <div className="clause-head">
          <span className="clause-no">Clause 1</span>
          <h2>How it works</h2>
          <p>Three rules, and nobody can hold the money hostage.</p>
        </div>
        <ol className="terms">
          <li>
            <span className="term-no mono">1.1</span>
            <div>
              <h3>Fund</h3>
              <p>The client deposits the full amount. It is locked in the contract until each milestone is settled.</p>
            </div>
          </li>
          <li>
            <span className="term-no mono">1.2</span>
            <div>
              <h3>Deliver</h3>
              <p>The freelancer submits each milestone with a fingerprint of the file. A review clock starts.</p>
            </div>
          </li>
          <li>
            <span className="term-no mono">1.3</span>
            <div>
              <h3>Get paid</h3>
              <p>The client approves. If the client stays silent past the window, the freelancer can still claim.</p>
            </div>
          </li>
        </ol>
      </section>

      <section className="clause">
        <div className="clause-head">
          <span className="clause-no">Clause 2</span>
          <h2>Who it is for</h2>
          <p>Everyone in the deal gets a rule they can rely on.</p>
        </div>
        <ul className="terms">
          <li>
            <span />
            <div>
              <h3>Freelancers</h3>
              <p>Deliver the work. If the client says nothing within the window, you can claim your payment.</p>
            </div>
          </li>
          <li>
            <span />
            <div>
              <h3>Clients</h3>
              <p>Your money stays locked until delivery. If nothing arrives by the deadline, you are refunded for that milestone.</p>
            </div>
          </li>
          <li>
            <span />
            <div>
              <h3>
                Landlords and lenders <span className="chip chip-fuse">Planned</span>
              </h3>
              <p>A short proof that someone earned enough, checked without seeing their wallet or their clients.</p>
            </div>
          </li>
        </ul>
      </section>

      <section className="clause">
        <div className="clause-head">
          <span className="clause-no">Clause 3</span>
          <h2>What makes it different</h2>
          <p>Most escrows wait for the client to approve. This one does not.</p>
        </div>
        <div>
          <div className="clock" aria-label="After delivery, the client has the review window to approve or dispute. After it closes, the freelancer can claim.">
            <div className="clock-bar">
              <span className="clock-review">Client can approve or dispute</span>
              <span className="clock-claim">Freelancer can claim</span>
            </div>
            <div className="clock-marks">
              <span>Delivered</span>
              <span>Review window closes</span>
            </div>
          </div>
          <ul className="terms">
            <li>
              <span />
              <div>
                <h3>
                  Silence clocks <span className="chip chip-ledger">Core</span>
                </h3>
                <p>No delivery by the deadline means the client is refunded. No answer within the review window means the freelancer is paid.</p>
              </div>
            </li>
            <li>
              <span />
              <div>
                <h3>
                  Private proof of income <span className="chip chip-fuse">Planned</span>
                </h3>
                <p>Turn your payment history into a short proof a landlord can check, without showing your wallet or your clients.</p>
              </div>
            </li>
          </ul>
        </div>
      </section>

      <section className="clause" id="get-started">
        <div className="clause-head">
          <span className="clause-no">Clause 4</span>
          <h2>Get started</h2>
          <p>You need a wallet to act on an agreement. Opening one to read does not need it.</p>
        </div>
        <ol className="terms">
          <li>
            <span className="term-no mono">4.1</span>
            <div>
              <h3>Install Varial</h3>
              <p>
                A free browser extension for Stellar, called Freighter until late 2026, for desktop browsers like Chrome or Firefox.{" "}
                <a href="https://varialwallet.com" target="_blank" rel="noreferrer">
                  Get Varial
                </a>
              </p>
            </div>
          </li>
          <li>
            <span className="term-no mono">4.2</span>
            <div>
              <h3>Switch it to Testnet</h3>
              <p>Click your account name at the top left, open settings, choose Network, then Test Net.</p>
            </div>
          </li>
          <li>
            <span className="term-no mono">4.3</span>
            <div>
              <h3>Add free test coins</h3>
              <p>Varial offers a free Friendbot top-up for testnet accounts, which covers the network fees.</p>
            </div>
          </li>
          <li>
            <span className="term-no mono">4.4</span>
            <div>
              <h3>Make three accounts</h3>
              <p>One agreement needs a freelancer, a client and an arbiter. Create extra accounts and switch between them.</p>
            </div>
          </li>
        </ol>
      </section>

      <section className="clause">
        <div className="clause-head">
          <span className="clause-no">Clause 5</span>
          <h2>Questions</h2>
          <p>The short answers.</p>
        </div>
        <Faq />
      </section>

      <section className="signoff">
        <div>
          <h2>Put it in writing.</h2>
          <p>Set up your first agreement in a minute. It runs on testnet, so nothing real is at stake.</p>
          <Link href="/agreements/new" className="btn">
            Create an agreement
          </Link>
          <Link href="/agreements" className="btn ghost">
            My agreements
          </Link>
        </div>
        <div className="sig-lines" aria-hidden="true">
          <div>
            <div className="sig" />
            <small>Freelancer</small>
          </div>
          <div>
            <div className="sig" />
            <small>Client</small>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}