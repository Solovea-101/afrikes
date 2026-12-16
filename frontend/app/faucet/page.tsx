"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { isAddress } from "viem";
import { Field, onSubmit, post, useAction } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { kes, short } from "@/lib/format";

export default function Faucet() {
  const { net, account, connect, mine, chain, refresh, write } = useWallet();
  const [to, setTo] = useState("");
  const { busy, run, status } = useAction();
  useEffect(() => { if (account) setTo((t) => t || account); }, [account]);

  const check = () => {
    const a = to.trim();
    if (!isAddress(a)) throw new Error("That is not a valid wallet address. It starts with 0x and has 42 characters.");
    return a;
  };
  const claim = () => run("Sending 1,000 AfriKES. This takes a few seconds…", async () => {
    const a = check();
    const { hash, gasSent } = await post("/api/faucet", { address: a, chainId: net.chain.id });
    await refresh();
    return {
      text: <>1,000 AfriKES sent to {short(a)}{gasSent && ", plus a little test USDC for network fees"}. Now try <Link href="/send">sending</Link> or <Link href="/redeem">redeeming</Link> it.</>,
      hash,
    };
  });
  const direct = () => run("Confirm in your wallet…", async () => {
    const a = check();
    return { hash: await write("claimFaucet", [a]), text: <>1,000 AfriKES sent to {short(a)}.</> };
  });

  return (
    <>
      <h1>Get test AfriKES</h1>
      <p>{net.api
        ? "Paste any wallet address. No need to connect. Each wallet can claim once an hour."
        : `On ${net.label} you claim with your own connected wallet, once an hour per address.`}</p>
      <form className="panel" onSubmit={onSubmit(net.api ? claim : account ? direct : connect)}>
        <Field label="Wallet address" placeholder="0x…" spellCheck={false} value={to} onChange={(e) => setTo(e.target.value)} />
        <button disabled={busy}>{net.api || account ? "Send me 1,000 AfriKES" : "Connect wallet"}</button>
        {status}
        <small>Faucet pool: {chain ? kes(chain.pool) : "…"} AfriKES left, all backed by the reserve.</small>
        {!net.api && <small>You need {net.chain.nativeCurrency.symbol} for the network fee. <a href={net.gasFaucet} target="_blank" rel="noreferrer">Get some free</a></small>}
        {net.api && mine && mine.gas > 0n && (
          <small>Not working? <button type="button" className="link" disabled={busy} onClick={direct}>Claim straight from the contract</button> with your own wallet.</small>
        )}
      </form>
    </>
  );
}
