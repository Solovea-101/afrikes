"use client";
import { useState } from "react";
import { keccak256, parseEventLogs, toBytes, type Hash } from "viem";
import { Field, NeedWallet, onSubmit, ReceiptLink, Reserve, Simulated, TxLink, useAction } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { abi } from "@/lib/abi";
import { isKenyanPhone, kes, parseKes } from "@/lib/format";

type Receipt = { receipt: string; ref: string; amount: bigint; hash: string; phone: string; at: string };

export default function Redeem() {
  const { net, client, mine, write } = useWallet();
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [unpaid, setUnpaid] = useState<{ hash: Hash; ref: string } | null>(null); // burned, but not yet paid out
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const { busy, run, status } = useAction();

  // SIMULATED payout. The amount comes from the burn on the blockchain, not from the form,
  // and the receipt code comes from the transaction, so a retry cannot pay twice.
  async function payout(hash: Hash, ref: string) {
    setUnpaid({ hash, ref });
    const { logs } = await client.getTransactionReceipt({ hash });
    const burn = parseEventLogs({ abi, eventName: "AfriKESRedeemed", logs })
      .find((l) => l.address.toLowerCase() === net.contract!.toLowerCase());
    if (!burn) throw new Error("No redeemed AfriKES found in that transaction.");
    const { amount } = burn.args;
    setUnpaid(null);
    setReceipt({ receipt: "SIM" + hash.slice(2, 11).toUpperCase(), ref, amount, hash, phone, at: new Date().toLocaleString("en-KE", { timeZone: "Africa/Nairobi" }) });
    return { text: <>Done. {kes(amount)} KES paid out.</> };
  }
  const redeem = () => run("Confirm in your wallet…", async (step) => {
    setReceipt(null);
    if (!isKenyanPhone(phone)) throw new Error("Enter a Kenyan phone number, like 0712 345 678.");
    const v = parseKes(amount);
    if (!v) throw new Error("Enter an amount with at most 2 decimals.");
    const ref = "OUT" + crypto.randomUUID().slice(0, 8).toUpperCase(); // the phone number never goes on-chain
    const hash = await write("redeem", [v, keccak256(toBytes(ref))]);
    step("AfriKES burned. Paying out shillings…");
    setAmount("");
    return payout(hash, ref);
  });

  return (
    <>
      <h1>Redeem for shillings</h1>
      <p>Your AfriKES is burned and the same number of shillings is paid out.</p>
      <NeedWallet>
        <form className="panel" onSubmit={onSubmit(redeem)}>
          <Simulated>No real M-Pesa payout is made.</Simulated>
          <p>You have <b>{mine ? kes(mine.balance) : "…"} AfriKES</b></p>
          <Field label="Amount in AfriKES" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)}
            hint={parseKes(amount) ? `You receive ${kes(parseKes(amount)!)} KES` : "You receive the same amount in KES"} />
          <Field label="M-Pesa number" type="tel" placeholder="0712 345 678" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <button disabled={busy || !!unpaid}>Redeem</button>
          {status}
          {unpaid && !busy && (
            <button type="button" className="alt" onClick={() => run("Paying out…", () => payout(unpaid.hash, unpaid.ref))}>Try the payout again</button>
          )}
        </form>
        {receipt && (
          <section className="receipt" aria-label="Payout receipt">
            <h2>Payout receipt</h2>
            <dl>
              <dt>Paid out</dt><dd>{kes(receipt.amount)} KES</dd>
              <dt>To</dt><dd>{receipt.phone}</dd>
              <dt>Receipt</dt><dd>{receipt.receipt}</dd>
              <dt>Reference</dt><dd>{receipt.ref}</dd>
              <dt>Time</dt><dd>{receipt.at}</dd>
              <dt>Burn</dt><dd><TxLink hash={receipt.hash} /></dd>
              <dt>To keep</dt><dd><ReceiptLink hash={receipt.hash} /></dd>
            </dl>
            <small>Simulated payout. No real money moved.</small>
          </section>
        )}
      </NeedWallet>
      <Reserve />
    </>
  );
}
