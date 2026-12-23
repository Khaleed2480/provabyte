"use client";
import { useWalletState } from "@/lib/useWallet";
import Link from "next/link";
import { useState } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { buildCreateAgreementBody, createAgreement, formatAmount, sumAmounts, type MilestoneForm } from "@/lib/escrow";

const newMilestone = (): MilestoneForm => ({ title: "", amount: "", deadline: "", reviewDays: "5" });

export default function NewAgreementPage() {
  const [wallet, setWallet] = useWalletState();
  const [client, setClient] = useState("");
  const [arbiter, setArbiter] = useState("");
  const [milestones, setMilestones] = useState<MilestoneForm[]>([newMilestone()]);
  const [errors, setErrors] = useState<string[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [createdId, setCreatedId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const totalValue = sumAmounts(milestones);
  const total = totalValue !== null ? formatAmount(totalValue) : null;
  const reviewDays = milestones[0]?.reviewDays || "5";

  function updateMilestone(index: number, patch: Partial<MilestoneForm>) {
    setMilestones((list) => list.map((m, i) => (i === index ? { ...m, ...patch } : m)));
  }

  async function handleCreate() {
    setStatus(null);
    setFailed(false);
    setPreview(null);
    setCreatedId(null);
    if (!wallet) return;
    const result = buildCreateAgreementBody({ freelancer: wallet, client, arbiter, milestones });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors([]);
    setPreview(JSON.stringify(result.body, null, 2));
    setBusy(true);
    try {
      const { agreementId, txHash } = await createAgreement(result.body, wallet);
      setCreatedId(agreementId);
      setStatus(`Agreement #${agreementId} created. Transaction: ${txHash}`);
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
      <p className="lede">Set the milestones once. After that, the contract keeps everyone honest.</p>

      <h2 className="section-title">Who is involved</h2>
      <div className="card">
        <label>
          Freelancer (you)
          <input value={wallet ?? ""} readOnly placeholder="Connect your wallet" className="mono" />
        </label>
        <label>
          Client address
          <input value={client} onChange={(e) => setClient(e.target.value)} placeholder="G…" className="mono" />
        </label>
        <label>
          Arbiter address (settles disputes)
          <input value={arbiter} onChange={(e) => setArbiter(e.target.value)} placeholder="G…" className="mono" />
        </label>
      </div>

      <h2 className="section-title">Milestones</h2>
      {milestones.map((m, i) => (
        <div key={i} className="card">
          <div className="card-title">
            <h3>Milestone {i + 1}</h3>
            {milestones.length > 1 && (
              <button type="button" className="ghost" onClick={() => setMilestones((l) => l.filter((_, j) => j !== i))}>
                Remove
              </button>
            )}
          </div>
          <label>
            Title
            <input value={m.title} onChange={(e) => updateMilestone(i, { title: e.target.value })} placeholder="e.g. Logo design" />
          </label>
          <div className="grid-2">
            <label>
              Amount (USDC)
              <input value={m.amount} inputMode="decimal" onChange={(e) => updateMilestone(i, { amount: e.target.value })} placeholder="0.00" className="mono" />
            </label>
            <label>
              Review window (days)
              <input value={m.reviewDays} inputMode="numeric" onChange={(e) => updateMilestone(i, { reviewDays: e.target.value })} className="mono" />
            </label>
          </div>
          <label>
            Delivery deadline
            <input type="datetime-local" value={m.deadline} onChange={(e) => updateMilestone(i, { deadline: e.target.value })} />
          </label>
        </div>
      ))}
      <button type="button" className="ghost" onClick={() => setMilestones((l) => [...l, newMilestone()])}>
        + Add milestone
      </button>

      <div className="card explain" style={{ marginTop: 18 }}>
        <p>
          <strong>In plain words:</strong> if the client says nothing for {reviewDays} day{reviewDays === "1" ? "" : "s"} after
          delivery, the freelancer can claim that payment. If nothing is delivered by the deadline, the client is refunded for
          that milestone only.
        </p>
      </div>

      <div className="card">
        <div className="card-title">
          <h3>Total to fund</h3>
          <span className="amount mono">{total ? `${total} USDC` : "—"}</span>
        </div>
        <button type="button" onClick={handleCreate} disabled={!wallet || busy}>
          {busy ? "Creating…" : "Create agreement"}
        </button>
        {!wallet && <p className="hash">Connect your wallet first.</p>}
      </div>

      {errors.length > 0 && (
        <div role="alert" className="alert">
          Fix these first:
          <ul>
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      {status && (
        <p role="status" className={failed ? "alert" : "notice"}>
          {status}
        </p>
      )}
      {createdId !== null && <Link href={`/agreements/${createdId}`}>Open agreement #{createdId}</Link>}
      {preview && (
        <details>
          <summary>What was sent to the API</summary>
          <pre>{preview}</pre>
        </details>
      )}

      <Footer />
    </main>
  );
}