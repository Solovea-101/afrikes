"use client";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { CopyButton, Field, NeedWallet } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { kes, parseKes } from "@/lib/format";

export default function Receive() {
  const { net, account } = useWallet();
  const [amount, setAmount] = useState("");
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  const value = parseKes(amount);
  const bad = amount.trim() !== "" && !value;
  const q = new URLSearchParams({ to: account ?? "" });
  if (value) q.set("amount", amount.replace(/,/g, "").trim());
  if (net.key !== "arc") q.set("net", net.key);
  const link = `${origin}/send?${q}`;

  return (
    <>
      <h1>Receive AfriKES</h1>
      <p>Ask the sender to scan this code. It opens the Send screen with your address filled in.</p>
      <NeedWallet>
        <div className="panel">
          {origin && !bad && (
            <div className="qr"><QRCodeSVG value={link} size={232} marginSize={2} title="Payment link QR code" /></div>
          )}
          <p>{value ? <>Asking for <b>{kes(value)} AfriKES</b> on {net.label}</> : <>Any amount, on {net.label}</>}</p>
          <p className="address">{account}</p>
          <Field id="ask" label="Amount to ask for, if you like" required={false} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)}
            hint={bad ? "Enter an amount above zero, with at most 2 decimals." : undefined} />
          <div className="actions">
            <CopyButton text={account ?? ""} label="Copy address" />
            <CopyButton text={link} label="Copy payment link" disabled={bad} />
          </div>
          {/localhost|127\.0\.0\.1/.test(origin) && <small>You are on localhost, so phones cannot open this code. It works on the live site.</small>}
        </div>
      </NeedWallet>
    </>
  );
}
