"use client";
import Link from "next/link";
import { Reserve } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { addressUrl } from "@/lib/chain";
import { kes, short } from "@/lib/format";

export default function Home() {
  const { net, account, mine, chain, connect } = useWallet();
  return (
    <>
      <section className="hero">
        {account ? (
          <>
            <p>Your balance, {short(account)}</p>
            <h1>{mine ? kes(mine.balance) : "…"} <small>AfriKES</small></h1>
            <p>Worth {mine ? kes(mine.balance) : "…"} KES. Always 1 to 1.</p>
            <div className="actions">
              <Link className="button" href="/send">Send</Link>
              <Link className="button alt" href="/receive">Receive</Link>
              <Link className="button alt" href="/redeem">Redeem for shillings</Link>
              {mine?.balance === 0n && <Link className="button alt" href="/faucet">Get test AfriKES</Link>}
            </div>
          </>
        ) : (
          <>
            <h1>One AfriKES is one shilling.</h1>
            <p>Every token is backed by a shilling in reserve, and you can swap it back at any time.</p>
            <div className="actions">
              <Link className="button" href="/faucet">Get 1,000 test AfriKES</Link>
              <button className="alt" onClick={connect}>Connect wallet</button>
            </div>
          </>
        )}
      </section>
      <Reserve />
      <section>
        <h2>Approved partners</h2>
        <p>Only these wallets can mint, and only after paying in shillings.</p>
        <ul className="plain">
          {chain?.partners.map((p) => <li key={p}><a href={addressUrl(net, p)} target="_blank" rel="noreferrer">{p}</a></li>)}
          {chain?.partners.length === 0 && <li>No partners approved yet.</li>}
        </ul>
      </section>
    </>
  );
}
