"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { isAddress } from "viem";
import { Field, onSubmit, post, useAction } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { abi } from "@/lib/abi";
import { clock, duration, kes, short } from "@/lib/format";

export default function Faucet() {
  const { net, client, account, connect, mine, chain, refresh, write } = useWallet();
  const [to, setTo] = useState("");
  const { busy, run, status } = useAction();
  useEffect(() => { if (account) setTo((t) => t || account); }, [account]);

  const size = chain ? kes(chain.faucetAmount).replace(/\.00$/, "") : "1,000";
  const wait = chain ? duration(chain.cooldown) : "cooldown period";

  const check = async () => {
    const a = to.trim();
    if (!isAddress(a)) throw new Error("That is not a valid wallet address. It starts with 0x and has 42 characters.");
    if (net.contract && chain) {
      const last = Number(await client.readContract({ address: net.contract, abi, functionName: "lastFaucetClaim", args: [a] }));
      const next = last + chain.cooldown;
      if (last && next > Date.now() / 1000) throw new Error(`This wallet has already claimed. It can claim again at ${clock(next)}.`);
    }
    return a;
  };
  const claim = () => run("Sending AfriKES. This takes a few seconds…", async () => {
    const a = await check();
    const { hash } = await post("/api/faucet", { address: a, chainId: net.chain.id });
    await refresh();
    const gas = await client.getBalance({ address: a }).catch(() => 1n);
    return {
      text: <>{size} AfriKES sent to {short(a)}. {gas === 0n
        ? <>This wallet has no test USDC, which pays the network fee. <a href={net.gasFaucet} target="_blank" rel="noreferrer">Get some free</a>, then try </>
        : "Now try "}<Link href="/send">sending</Link> or <Link href="/redeem">redeeming</Link> it.</>,
      hash,
    };
  });
  const direct = () => run("Confirm in your wallet…", async () => {
    const a = await check();
    return { hash: await write("claimFaucet", [a]), text: <>{size} AfriKES sent to {short(a)}.</> };
  });

  return (
    <>
      <h1>Get test AfriKES</h1>
      <p>{net.api
        ? `Paste any wallet address. No need to connect. Each wallet can claim once every ${wait}.`
        : `On ${net.label} you claim with your own connected wallet, once every ${wait} per address.`}</p>
      <form className="panel" onSubmit={onSubmit(net.api ? claim : account ? direct : connect)}>
        <Field label="Wallet address" placeholder="0x…" spellCheck={false} value={to} onChange={(e) => setTo(e.target.value)} />
        <button disabled={busy}>{net.api || account ? `Send me ${size} AfriKES` : "Connect wallet"}</button>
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
