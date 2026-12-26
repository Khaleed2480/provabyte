import { EXPLORER_TX_URL } from "@/config";

export default function TxLink({ hash }: { hash: string }) {
  return (
    <a href={`${EXPLORER_TX_URL}${hash}`} target="_blank" rel="noreferrer" className="mono">
      {hash.slice(0, 8)}…{hash.slice(-4)}
    </a>
  );
}
