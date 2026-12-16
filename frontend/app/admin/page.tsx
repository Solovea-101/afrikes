"use client";
import { useState } from "react";
import { isAddress } from "viem";
import { Field, NeedWallet, onSubmit, useAction } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { short } from "@backend/shared/format";

function WalletControl({ title, text, fn, yes, no }: { title: string; text: string; fn: "setPartner" | "setFrozen"; yes: string; no: string }) {
  const { write } = useWallet();
  const [to, setTo] = useState("");
  const { busy, run, status } = useAction();
  const go = (on: boolean) => run("Confirm in your wallet…", async () => {
    const a = to.trim();
    if (!isAddress(a)) throw new Error("That is not a valid wallet address.");
    return { hash: await write(fn, [a, on]), text: <>{on ? yes : no}: {short(a)}.</> };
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
              return { hash: await write(was ? "unpause" : "pause"), text: was ? "Resumed." : "Paused." };
            })}>{chain?.paused ? "Resume" : "Pause"}</button>
          {status}
        </div>
        <div className="two">
          <WalletControl title="Partners" text="Approved partners can mint after paying in." fn="setPartner" yes="Approve" no="Remove" />
          <WalletControl title="Freeze a wallet" text="A frozen wallet cannot send, receive or redeem." fn="setFrozen" yes="Freeze" no="Unfreeze" />
        </div>
      </NeedWallet>
    </>
  );
}
