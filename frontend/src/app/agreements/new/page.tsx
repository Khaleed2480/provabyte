"use client";
import { useWalletState } from "@/lib/useWallet";
import Link from "next/link";
import { useEffect, useState } from "react";
import Header from "@/components/Header";
import Money from "@/components/Money";
import ErrorList from "@/components/agreement/ErrorList";
import MilestoneFields from "@/components/agreement/MilestoneFields";
import { api } from "@/lib/api";
import {
  buildCreateAgreementBody, createAgreement, describeReview, formatAmount, newMilestone, sumAmounts, type MilestoneForm,
} from "@/lib/escrow";

export default function NewAgreementPage() {
  const [wallet, setWallet] = useWalletState();
  const [client, setClient] = useState("");
  const [arbiter, setArbiter] = useState("");
  const [milestones, setMilestones] = useState<MilestoneForm[]>([newMilestone()]);
  const [tried, setTried] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [createdId, setCreatedId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  // Starts with the Provabyte arbiter. Both sides can agree on someone else.
  useEffect(() => {
    api.network().then((n) => setArbiter((typed) => typed || (n.arbiter ?? ""))).catch(() => {});
  }, []);

  const totalValue = sumAmounts(milestones);
  const total = totalValue !== null ? formatAmount(totalValue) : null;
  const review = milestones[0] ? describeReview(milestones[0]) : "";

  // Once a submit was tried, the list shrinks as each field is fixed.
  const checked = tried && wallet ? buildCreateAgreementBody({ freelancer: wallet, client, arbiter, milestones }) : null;
  const errors = checked && !checked.ok ? checked.errors : [];

  async function handleCreate() {
    setStatus(null);
    setFailed(false);
    setCreatedId(null);
    if (!wallet) return;
    setTried(true);
    const result = buildCreateAgreementBody({ freelancer: wallet, client, arbiter, milestones });
    if (!result.ok) return;
    setBusy(true);
    try {
      const { agreementId, txHash } = await createAgreement(result.body, wallet);
      setCreatedId(agreementId);
      setStatus(`Agreement #${agreementId} created. Transaction: ${txHash}`);
      setTried(false);
    } catch (e) {
      setFailed(true);
      setStatus(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Header address={wallet} onConnected={setWallet} />

      <h1 className="page-title">New agreement</h1>
      <p className="lede">
        Use this when you already know the other side&apos;s wallet address. Hiring through a chat? Send the offer there instead, and
        the addresses fill themselves in.
      </p>

      <div className="split">
        <div>
          <h2 className="section-title">Who is involved</h2>
          <div className="card">
            <label>
              Freelancer (you)
              <input value={wallet ?? ""} readOnly placeholder="Sign in or connect a wallet" className="mono" />
            </label>
            <label>
              Client address
              <input value={client} onChange={(e) => setClient(e.target.value)} placeholder="G…" className="mono" spellCheck={false} autoComplete="off" />
            </label>
            <label>
              Arbiter address (settles disputes)
              <input value={arbiter} onChange={(e) => setArbiter(e.target.value)} placeholder="G…" className="mono" spellCheck={false} autoComplete="off" />
            </label>
          </div>
          <h2 className="section-title">Milestones</h2>
          <MilestoneFields milestones={milestones} onChange={setMilestones} />
        </div>

        <aside className="split-aside" aria-label="Summary">
          <div className="card">
            <p className="small m-0">Total to fund</p>
            <p className="text-3xl">
              <Money amount={total ?? "0"} />
            </p>
            <p className="small">
              If the client says nothing for {review} after delivery, the freelancer can claim that payment. If nothing is delivered
              by the deadline, the client can refund that milestone.
            </p>
            <p className="small">Anyone with the link can read these titles. Offers sent in chat stay private.</p>
            <button type="button" className="w-full" onClick={handleCreate} disabled={!wallet || busy}>
              {busy ? "Creating…" : "Create agreement"}
            </button>
            {!wallet && <p className="small mt-3">Sign in or connect a wallet first.</p>}
          </div>
          <ErrorList errors={errors} />
          {status && (
            <p role="status" className={failed ? "alert" : "notice"}>
              {status}
            </p>
          )}
          {createdId !== null && (
            <Link href={`/agreements/${createdId}`} className="btn w-full">
              Open agreement #{createdId}
            </Link>
          )}
        </aside>
      </div>
    </main>
  );
}
