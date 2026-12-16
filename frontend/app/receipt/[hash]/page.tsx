"use client";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { isHash, parseEventLogs, TransactionReceiptNotFoundError } from "viem";
import { CopyButton, TxLink } from "@/components/ui";
import { abi } from "@/lib/abi";
import { clientFor, findNet, type Net } from "@/lib/chain";
import { toRow, type Row } from "@/lib/events";
import { kes } from "@/lib/format";

const TITLES: Record<string, string> = {
  "Paid in": "Shilling deposit", Minted: "AfriKES minted", Sent: "AfriKES sent", Redeemed: "AfriKES redeemed", Faucet: "Faucet claim",
};
type Found = { net: Net; rows: Row[]; block: bigint; at: string };

export default function ReceiptPage() {
  const { hash } = useParams<{ hash: string }>();
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState("");
  const [url, setUrl] = useState("");

  const load = useCallback(async () => {
    setError(""); setFound(null); setUrl(window.location.href);
    // The link names its network, so it opens correctly whatever network is selected.
    const net = findNet(new URLSearchParams(window.location.search).get("net") ?? "arc");
    if (!isHash(hash) || !net) return setError("This receipt link is not valid.");
    if (!net.contract) return setError("No AfriKES contract is set yet.");
    try {
      const client = clientFor(net);
      const r = await client.getTransactionReceipt({ hash });
      const logs = r.logs.filter((l) => l.address.toLowerCase() === net.contract!.toLowerCase());
      const rows = r.status === "success"
        ? parseEventLogs({ abi, logs }).map((l) => toRow(l, net.contract!)).filter((x): x is Row => !!x) : [];
      if (!rows.length) return setError("That transaction did not move any AfriKES.");
      const { timestamp } = await client.getBlock({ blockNumber: r.blockNumber });
      const at = new Date(Number(timestamp) * 1000).toLocaleString("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "long", timeStyle: "medium" });
      setFound({ net, rows, block: r.blockNumber, at });
    } catch (e) {
      setError(e instanceof TransactionReceiptNotFoundError
        ? `No transaction found on ${net.label} for this receipt. If you just sent it, try again in a moment.`
        : `Could not reach ${net.label}. Try again.`);
    }
  }, [hash]);
  useEffect(() => { load(); }, [load]);

  if (error) return <><h1>Receipt</h1><p className="bad" role="alert">{error}</p><div><button onClick={load}>Try again</button></div></>;
  if (!found) return <><h1>Receipt</h1><p role="status">Reading from the blockchain…</p></>;
  return (
    <>
      {found.rows.map((r) => (
        <section className="receipt full" key={r.id} aria-label="Receipt">
          <h1>{TITLES[r.what]}</h1>
          <p className="sum">{kes(r.amount)} <small>{r.what === "Paid in" ? "KES" : "AfriKES"}</small></p>
          <dl>
            <dt>Status</dt><dd>Confirmed</dd>
            <dt>Time</dt><dd>{found.at}, Nairobi</dd>
            {r.details.map(([k, v]) => [<dt key={k}>{k}</dt>, <dd key={k + v}>{v}</dd>])}
            {r.ref && <><dt>Reference hash</dt><dd>{r.ref}</dd></>}
            <dt>Network</dt><dd>{found.net.chain.name}, chain {found.net.chain.id}</dd>
            <dt>Block</dt><dd>{found.block.toString()}</dd>
            <dt>Transaction</dt><dd>{r.hash}</dd>
          </dl>
          {r.what === "Redeemed" && <p>{kes(r.amount)} AfriKES was burned and the reserve fell by {kes(r.amount)} KES. The M-Pesa payout is simulated.</p>}
          {r.what === "Paid in" && <p>The shilling payment is simulated.</p>}
          <small>Test network only. This receipt has no real value.</small>
        </section>
      ))}
      <div className="actions noprint">
        <button onClick={() => window.print()}>Print or save as PDF</button>
        <CopyButton text={url} label="Copy link" />
        <span className="inline"><TxLink hash={hash} net={found.net} /></span>
      </div>
    </>
  );
}
