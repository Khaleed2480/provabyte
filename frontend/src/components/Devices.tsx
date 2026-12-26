"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import DeviceCode from "@/components/DeviceCode";
import QrCode from "@/components/QrCode";
import { addDevice, cancelLink, listDevices, removeDevice, startLink, type Device, type DeviceList } from "@/lib/devices";
import { errorMessage } from "@/lib/http";
import type { PasskeyInfo } from "@/lib/passkey";
import { refreshSession } from "@/lib/session";

const POLL_MS = 2500;
const day = (iso: string) => new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });

// Every device has its own key. Any one of them can sign in, pay, and remove a lost one.
export default function Devices({ address, passkey }: { address: string; passkey: PasskeyInfo }) {
  const [list, setList] = useState<DeviceList | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<Device | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const wallet = { address, passkey };
  const asking = link ? list?.asking : null;

  // Read once, then keep looking only while a link is open and nobody has answered it.
  useEffect(() => {
    let live = true;
    const load = () => listDevices().then((l) => live && setList(l)).catch((e) => live && setError(errorMessage(e)));
    void load();
    const timer = link && !asking ? setInterval(load, POLL_MS) : undefined;
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [link, asking]);

  async function run(done: string, job: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await job();
      setNotice(done);
    } catch (e) {
      setError(errorMessage(e, "That did not work. Try again."));
    } finally {
      setBusy(false);
    }
  }

  const open = () =>
    run("", async () => {
      const { token } = await startLink();
      // After the # sign, so the secret part never reaches a server log.
      setLink(`${window.location.origin}/link#${token}`);
      setCopied(false);
    });
  const close = () =>
    run("", async () => {
      setLink(null);
      await cancelLink();
    });
  const approve = () =>
    run(`${asking?.label} is added. It can sign in now.`, async () => {
      await addDevice(wallet, asking!);
      setLink(null);
      await refreshSession();
    });
  const remove = (device: Device) =>
    run(`${device.label} is removed. It can no longer sign in or pay.`, async () => {
      await removeDevice(wallet, device);
      setLeaving(null);
      await refreshSession();
      setList(await listDevices());
    });

  async function copy() {
    await navigator.clipboard.writeText(link!);
    setCopied(true);
  }

  return (
    <section className="card" id="devices">
      <h2 className="text-lg">Your devices</h2>
      <p className="mt-1 text-muted">
        {list && list.devices.length < 2 ? "Add a second device, so losing this one does not lose your account." : "Any of these can sign in and pay. If you lose one, remove it here."}
      </p>

      <ul className="ledger">
        {list?.devices.map((d) => (
          <li key={d.credentialId}>
            <span>
              <b>{d.label}</b>
              <span className="small block">{d.current ? "This device" : `Added ${day(d.addedAt)}`}{d.backup === "synced" && ", backed up"}</span>
            </span>
            {!d.current && <button type="button" className="ghost" disabled={busy} onClick={() => setLeaving(d)}>Remove<span className="sr-only"> {d.label}</span></button>}
          </li>
        ))}
      </ul>

      {leaving && (
        <div className="notice" role="group" aria-label={`Remove ${leaving.label}`}>
          <p>Remove <b>{leaving.label}</b>? It is signed out at once and can never pay from this wallet again.</p>
          <div className="actions">
            <button type="button" autoFocus disabled={busy} onClick={() => remove(leaving)}>{busy ? "Removing…" : "Remove it"}</button>
            <button type="button" className="ghost" disabled={busy} onClick={() => setLeaving(null)}>Keep it</button>
          </div>
        </div>
      )}

      {!link && !leaving && <button type="button" disabled={busy || !list} onClick={open}>Add another device</button>}

      {link && !asking && (
        <div className="device-link">
          <QrCode value={link} label="Code that opens the link on your other device" />
          <div>
            <p><b>Scan this with your other device.</b></p>
            <p className="text-muted">No camera on it? Copy the link and open it there. It works once, for 15 minutes.</p>
            <div className="actions">
              <button type="button" className="ghost" onClick={copy}>
                {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
                {copied ? "Copied" : "Copy link"}
              </button>
              <button type="button" className="ghost" disabled={busy} onClick={close}>Cancel</button>
            </div>
            <p role="status" className="small mt-3">Waiting for the other device.</p>
          </div>
        </div>
      )}

      {asking && (
        <div role="group" aria-label="Approve the new device">
          <p role="status"><b>{asking.label}</b> wants to join your account.</p>
          <DeviceCode of={asking} />
          <p>Does it show the same code? <b>If not, do not approve.</b> An approved device can spend your money.</p>
          <div className="actions">
            <button type="button" disabled={busy} onClick={approve}>{busy ? "Adding…" : "Same code, approve"}</button>
            <button type="button" className="ghost" disabled={busy} onClick={close}>Refuse</button>
          </div>
        </div>
      )}

      {notice && <p role="status" className="notice">{notice}</p>}
      {error && <p role="alert" className="alert">{error}</p>}
    </section>
  );
}
