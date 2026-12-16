"use client";
import { useEffect, useState } from "react";
import { ReceiptLink, TxLink } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { loadHistory, type Row } from "@/lib/events";
import { kes, short } from "@/lib/format";

export default function History() {
  const { net, account, version } = useWallet();
  const [data, setData] = useState<{ rows: Row[]; complete: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  useEffect(() => setData(null), [net]);
  useEffect(() => {
    if (!net.contract) return;
    let live = true;
    const go = () => loadHistory(net)
      .then((d) => { if (live) { setData(d); setFailed(false); } })
      .catch(() => { if (live) setFailed(true); });
    go();
    const t = setInterval(go, 15000);
    return () => { live = false; clearInterval(t); };
  }, [net, version]);
  const shown = data?.rows.filter((r) => !onlyMine || !account || r.wallets.includes(account.toLowerCase()));
  return (
    <>
      <h1>History</h1>
      {account && <label className="check"><input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} /> Only my wallet</label>}
      {failed && <p className="bad" role="status">Could not load history. Retrying.</p>}
      {net.contract && !data && !failed && <p>Loading from {net.label}…</p>}
      {shown?.length === 0 && <p>Nothing here yet.</p>}
      {!!shown?.length && (
        <div className="scroll">
          <table>
            <thead><tr><th>Action</th><th>Wallet</th><th className="num">Amount</th><th>Reference</th><th>Receipt</th><th>Explorer</th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}><td>{r.what}</td><td>{r.who}</td><td className="num">{kes(r.amount)}</td><td>{r.ref ? short(r.ref) : ""}</td><td><ReceiptLink hash={r.hash} /></td><td><TxLink hash={r.hash} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && !data.complete && <p><small>Showing recent activity only. Older actions are on the explorer.</small></p>}
    </>
  );
}
