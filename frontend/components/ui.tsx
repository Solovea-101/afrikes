"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { addressUrl, CONTRACT, txUrl } from "@backend/shared/chain";
import { explain, kes, short } from "@backend/shared/format";
import { useWallet } from "./wallet";

const LINKS = [["/", "Home"], ["/mint", "Mint"], ["/send", "Send"], ["/redeem", "Redeem"], ["/faucet", "Faucet"], ["/history", "History"]];

export function Header() {
  const path = usePathname();
  const { account, mine, chain, connect, walletError, offline } = useWallet();
  const links = mine?.admin ? [...LINKS, ["/admin", "Admin"]] : LINKS;
  return (
    <>
      <header className="top">
        <Link href="/" className="brand">AfriKES</Link>
        <nav aria-label="Main">
          {links.map(([href, label]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>
          ))}
        </nav>
        {account
          ? <a className="wallet" href={addressUrl(account)} target="_blank" rel="noreferrer">{short(account)}</a>
          : <button className="small" onClick={connect}>Connect wallet</button>}
      </header>
      {walletError && <p className="banner bad" role="alert">{walletError}</p>}
      {!CONTRACT && <p className="banner bad">No contract is set yet. Deploy it, then set NEXT_PUBLIC_AFRIKES_ADDRESS.</p>}
      {offline && <p className="banner bad" role="status">Cannot reach Arc Testnet. Retrying every few seconds.</p>}
      {chain?.paused && <p className="banner bad" role="status">AfriKES is paused by the admin. Nothing can move right now.</p>}
      {mine?.frozen && <p className="banner bad" role="status">This wallet is frozen by the admin.</p>}
    </>
  );
}

export function Reserve() {
  const { chain } = useWallet();
  const pct = chain && chain.reserve > 0n ? Number((chain.supply * 10000n) / chain.reserve) / 100 : 0;
  return (
    <section className="reserve" aria-label="Reserve">
      <div className="bar-row">
        <span>Shillings in reserve</span>
        <strong>{chain ? kes(chain.reserve) : "…"} <small>KES</small></strong>
        <div className="bar"><i style={{ width: chain && chain.reserve > 0n ? "100%" : 0 }} /></div>
      </div>
      <div className="bar-row supply">
        <span>AfriKES in circulation</span>
        <strong>{chain ? kes(chain.supply) : "…"}</strong>
        <div className="bar"><i style={{ width: `${pct}%` }} /></div>
      </div>
      <p className="note">
        {chain
          ? <>{chain.supply <= chain.reserve ? "Fully backed." : "Not fully backed."} The gap of {kes(chain.reserve - chain.supply)} KES is paid in but not yet minted, including {kes(chain.pool)} set aside for the faucet. Read live from the contract.</>
          : "Reading the contract…"}
      </p>
    </section>
  );
}

export type Outcome = { text: ReactNode; hash?: string };

/** Runs one action at a time and shows its progress, result or error. */
export function useAction() {
  const [busy, setBusy] = useState("");
  const [done, setDone] = useState<Outcome | null>(null);
  const [error, setError] = useState("");
  async function run(label: string, job: (step: (s: string) => void) => Promise<Outcome>) {
    if (busy) return;
    setBusy(label); setDone(null); setError("");
    try { setDone(await job(setBusy)); } catch (e) { setError(explain(e)); } finally { setBusy(""); }
  }
  const status = (
    <div className="status" aria-live="polite">
      {busy && <p className="pending">{busy}</p>}
      {error && <p className="bad">{error}</p>}
      {done && <div className="good">{done.text}{done.hash && <> <TxLink hash={done.hash} /></>}</div>}
    </div>
  );
  return { busy: !!busy, run, status };
}

export const TxLink = ({ hash }: { hash: string }) => (
  <a href={txUrl(hash)} target="_blank" rel="noreferrer">View on explorer</a>
);

export function Field({ label, hint, ...input }: { label: string; hint?: ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="field">
      <span>{label}</span>
      <input autoComplete="off" required {...input} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

export const onSubmit = (fn: () => void) => (e: FormEvent) => { e.preventDefault(); fn(); };
export const Simulated = ({ children }: { children: ReactNode }) => <p className="sim"><b>Simulated.</b> {children}</p>;

export function NeedWallet({ children }: { children: ReactNode }) {
  const { account, connect } = useWallet();
  if (account) return <>{children}</>;
  return (
    <div className="panel">
      <p>Connect a wallet to continue. We will switch it to Arc Testnet for you.</p>
      <button onClick={connect}>Connect wallet</button>
    </div>
  );
}

export async function post(path: string, body: unknown) {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: "The server did not respond properly. Try again." }));
  if (!res.ok) throw new Error(data.error);
  return data;
}
