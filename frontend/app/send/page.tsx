"use client";
import { useEffect, useState } from "react";
import { isAddress } from "viem";
import { Field, NeedWallet, onSubmit, useAction } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { findNet } from "@/lib/chain";
import { kes, parseKes, short } from "@/lib/format";

export default function Send() {
  const { mine, write, setNet } = useWallet();
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [link, setLink] = useState<"" | "ok" | "bad">("");
  const { busy, run, status } = useAction();
  useEffect(() => { // filled in by a QR code from the Receive screen
    const q = new URLSearchParams(window.location.search);
    const address = q.get("to");
    if (!address) return;
    const net = findNet(q.get("net") ?? "arc");
    if (!net || !isAddress(address)) { setLink("bad"); return; }
    setNet(net.key);
    setTo(address);
    if (parseKes(q.get("amount") ?? "")) setAmount(q.get("amount")!);
    setLink("ok");
  }, [setNet]);
  const send = () => run("Confirm in your wallet…", async () => {
    const address = to.trim();
    if (!isAddress(address)) throw new Error("That is not a valid wallet address. Check it and paste again.");
    const v = parseKes(amount);
    if (!v) throw new Error("Enter an amount with at most 2 decimals.");
    const hash = await write("transfer", [address, v]);
    setAmount("");
    return { text: <>Sent {kes(v)} AfriKES to {short(address)}.</>, hash };
  });
  return (
    <>
      <h1>Send AfriKES</h1>
      {link === "ok" && <p className="banner">Filled in from a payment link. Check the address and amount before you send.</p>}
      {link === "bad" && <p className="banner bad">This payment link is not valid here. Ask for a new one.</p>}
      <NeedWallet>
        <form className="panel" onSubmit={onSubmit(send)}>
          <p>You have <b>{mine ? kes(mine.balance) : "…"} AfriKES</b></p>
          <Field label="To wallet address" placeholder="0x…" spellCheck={false} value={to} onChange={(e) => setTo(e.target.value)} />
          <Field label="Amount in AfriKES" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <button disabled={busy}>Send</button>
          {status}
        </form>
      </NeedWallet>
    </>
  );
}
