"use client";
import { useEffect, useState } from "react";
import { isAddress, type Address } from "viem";
import { Field, NeedWallet, onSubmit, useAction } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { addressUrl } from "@/lib/chain";
import { loadFrozen } from "@/lib/events";
import { short } from "@/lib/format";

function WalletControl({ title, text, fn, yes, no }: { title: string; text: string; fn: "setPartner" | "setFrozen"; yes: string; no: string }) {
  const { write } = useWallet();
  const [to, setTo] = useState("");
  const { busy, run, status } = useAction();
  const go = (on: boolean) => run("Confirm in your wallet…", async () => {
    const a = to.trim();
    if (!isAddress(a)) throw new Error("That is not a valid wallet address.");
    return { receipt: false, hash: await write(fn, [a, on]), text: <>{on ? yes : no} done for {short(a)}.</> };
  });
  return (
    <form className="panel" onSubmit={onSubmit(() => go(true))}>
      <h2>{title}</h2>
      <p>{text}</p>
      <Field label="Wallet address" placeholder="0x…" spellCheck={false} value={to} onChange={(e) => setTo(e.target.value)} />
      <div className="actions">
        <button disabled={busy}>{yes}</button>
        <button type="button" className="alt" disabled={busy} onClick={() => go(false)}>{no}</button>
      </div>
      {status}
    </form>
  );
}

function FrozenList() {
  const { net, version, write } = useWallet();
  const [data, setData] = useState<{ wallets: Address[]; complete: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const { busy, run, status } = useAction();
  useEffect(() => {
    if (!net.contract) return;
    let live = true;
    const go = () => loadFrozen(net)
      .then((d) => { if (live) { setData(d); setFailed(false); } })
      .catch(() => { if (live) setFailed(true); });
    go();
    const t = setInterval(go, 15000);
    return () => { live = false; clearInterval(t); };
  }, [net, version]);
  return (
    <section className="panel" aria-label="Frozen wallets">
      <h2>Frozen wallets</h2>
      {failed && <p className="bad" role="status">Could not load the list. Retrying.</p>}
      {!data && !failed && <p>Loading…</p>}
      {data?.wallets.length === 0 && <p>No wallets are frozen.</p>}
      <ul className="plain rows">
        {data?.wallets.map((w) => (
          <li key={w}>
            <a href={addressUrl(net, w)} target="_blank" rel="noreferrer">{w}</a>
            <button className="alt small" disabled={busy} aria-label={`Unfreeze ${short(w)}`}
              onClick={() => run("Confirm in your wallet…", async () => ({ receipt: false, hash: await write("setFrozen", [w, false]), text: <>Unfroze {short(w)}.</> }))}>Unfreeze</button>
          </li>
        ))}
      </ul>
      {status}
      {data && !data.complete && <small>Wallets frozen long ago may be missing from this list.</small>}
    </section>
  );
}

export default function Admin() {
  const { mine, chain, write } = useWallet();
  const { busy, run, status } = useAction();
  return (
    <>
      <h1>Admin</h1>
      <NeedWallet>
        {mine && !mine.admin && <p className="banner">This wallet is not the admin. The contract will refuse these actions.</p>}
        <div className="panel">
          <h2>{chain?.paused ? "AfriKES is paused" : "AfriKES is running"}</h2>
          <p>Pausing stops every mint, transfer and redemption.</p>
          <button className={chain?.paused ? "" : "danger"} disabled={busy || !chain}
            onClick={() => run("Confirm in your wallet…", async () => {
              const was = chain!.paused;
              return { receipt: false, hash: await write(was ? "unpause" : "pause"), text: was ? "Resumed." : "Paused." };
            })}>{chain?.paused ? "Resume" : "Pause"}</button>
          {status}
        </div>
        <div className="two">
          <WalletControl title="Partners" text="Approved partners can mint after paying in." fn="setPartner" yes="Approve" no="Remove" />
          <WalletControl title="Freeze a wallet" text="A frozen wallet cannot send, receive or redeem." fn="setFrozen" yes="Freeze" no="Unfreeze" />
        </div>
        <FrozenList />
      </NeedWallet>
    </>
  );
}
