"use client";
import { useState } from "react";
import { isAddress } from "viem";
import { Field, NeedWallet, onSubmit, useAction } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { kes, parseKes, short } from "@backend/shared/format";

export default function Send() {
  const { mine, write } = useWallet();
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const { busy, run, status } = useAction();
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
