"use client";
import Link from "next/link";
import { useState } from "react";
import { Field, NeedWallet, onSubmit, post, Reserve, Simulated, useAction } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { kes, parseKes } from "@/lib/format";

export default function Mint() {
  const { net, chain, account, mine, write, refresh } = useWallet();
  const [phone, setPhone] = useState("");
  const [paid, setPaid] = useState("10000");
  const [amount, setAmount] = useState("10000");
  const pay = useAction();
  const mint = useAction();

  const doPay = () => pay.run("Sending the payment request to your phone…", async (step) => {
    await new Promise((r) => setTimeout(r, 1200)); // stands in for entering the M-Pesa PIN
    step("Payment received. Recording it in the reserve…");
    const { paymentRef, hash } = await post("/api/deposit", { partner: account, amount: paid, phone, chainId: net.chain.id });
    await refresh();
    setAmount(paid);
    return { text: <>Received {kes(parseKes(paid)!)} KES, reference {paymentRef}. You can now mint it.</>, hash };
  });

  const doMint = () => mint.run("Checking with the contract, then your wallet…", async () => {
    const v = parseKes(amount);
    if (!v) throw new Error("Enter an amount with at most 2 decimals.");
    const hash = await write("mint", [v]);
    return { text: <>Minted {kes(v)} AfriKES.</>, hash };
  });

  return (
    <>
      <h1>Mint AfriKES</h1>
      <p>Approved partners pay in shillings, then mint the same amount.</p>
      <NeedWallet>
        {mine && !mine.partner && <p className="banner">This wallet is not an approved partner. You can try, and the contract will refuse.</p>}
        <div className="two">
          <form className="panel" onSubmit={onSubmit(doPay)}>
            <h2>Pay in shillings</h2>
            <Simulated>No real M-Pesa payment is made.</Simulated>
            <Field label="M-Pesa number" type="tel" placeholder="0712 345 678" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <Field label="Amount in KES" inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value)} />
            <button disabled={pay.busy || !net.api}>Pay with M-Pesa</button>
            {!net.api && <p className="banner">Simulated deposits are only connected on Arc Testnet for now.</p>}
            {pay.status}
          </form>
          {chain?.approvals ? (
          <div className="panel">
            <h2>Request the mint</h2>
            <p>Paid in and ready to mint: <b>{mine ? kes(mine.credit) : "…"} KES</b></p>
            <p>Two approvers must agree before new AfriKES is created.</p>
            <Link className="button" href="/approvals">Go to approvals</Link>
          </div>
          ) : (
          <form className="panel" onSubmit={onSubmit(doMint)}>
            <h2>Mint the same amount</h2>
            <p>Paid in and ready to mint: <b>{mine ? kes(mine.credit) : "…"} KES</b></p>
            <Field label="Amount in AfriKES" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)}
              hint="Ask for more than you paid in and the contract refuses." />
            <button disabled={mint.busy}>Mint</button>
            {mint.status}
          </form>
          )}
        </div>
      </NeedWallet>
      <Reserve />
    </>
  );
}
