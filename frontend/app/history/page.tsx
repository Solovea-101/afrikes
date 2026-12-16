"use client";
import { useEffect, useState } from "react";
import { TxLink } from "@/components/ui";
import { client, useWallet } from "@/components/wallet";
import { abi } from "@backend/shared/abi";
import { CONTRACT, DEPLOY_BLOCK } from "@backend/shared/chain";
import { kes, short } from "@backend/shared/format";
import { zeroAddress } from "viem";

type Row = { id: string; block: bigint; index: number; what: string; who: string; amount: bigint; ref?: string; hash: string; wallets: string[] };
const SPAN = 9000n; // Arc's public endpoint refuses much larger ranges
const MAX_CALLS = 20;

async function load(): Promise<Row[]> {
  const latest = await client.getBlockNumber();
  const ranges: [bigint, bigint][] = [];
  for (let to = latest; to >= DEPLOY_BLOCK && ranges.length < MAX_CALLS; to -= SPAN + 1n) {
    const from = to > DEPLOY_BLOCK + SPAN ? to - SPAN : DEPLOY_BLOCK;
    ranges.push([from, to]);
    if (from === DEPLOY_BLOCK) break;
  }
  const logs = (await Promise.all(ranges.map(([fromBlock, toBlock]) =>
    client.getContractEvents({ address: CONTRACT!, abi, fromBlock, toBlock })))).flat();
  return logs.flatMap((l): Row[] => {
    const a = l.args as any;
    const row = (what: string, who: string, amount: bigint, wallets: string[], ref?: string) =>
      [{ id: `${l.transactionHash}-${l.logIndex}`, block: l.blockNumber!, index: l.logIndex!, what, who, amount, ref, hash: l.transactionHash!, wallets: wallets.map((w) => w.toLowerCase()) }];
    switch (l.eventName) {
      case "DepositConfirmed": return row("Paid in", a.partner === CONTRACT ? "Faucet pool" : short(a.partner), a.amount, [a.partner], a.paymentRef);
      case "Minted": return row("Minted", short(a.partner), a.amount, [a.partner]);
      case "Redeemed": return row("Redeemed", short(a.holder), a.amount, [a.holder], a.payoutRef);
      case "FaucetClaimed": return row("Faucet", short(a.to), a.amount, [a.to]);
      case "Transfer":
        if (a.from === zeroAddress || a.to === zeroAddress) return []; // already listed as a mint or redeem
        return row("Sent", `${short(a.from)} to ${short(a.to)}`, a.value, [a.from, a.to]);
      default: return [];
    }
  }).sort((x, y) => (x.block === y.block ? y.index - x.index : x.block > y.block ? -1 : 1));
}

export default function History() {
  const { account } = useWallet();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  useEffect(() => {
    if (!CONTRACT) return;
    const go = () => load().then((r) => { setRows(r); setFailed(false); }).catch(() => setFailed(true));
    go();
    const t = setInterval(go, 15000);
    return () => clearInterval(t);
  }, []);
  const shown = rows?.filter((r) => !onlyMine || !account || r.wallets.includes(account.toLowerCase()));
  return (
    <>
      <h1>History</h1>
      {account && <label className="check"><input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} /> Only my wallet</label>}
      {failed && <p className="bad" role="status">Could not load history. Retrying.</p>}
      {!rows && !failed && <p>Loading from Arc Testnet…</p>}
      {shown?.length === 0 && <p>Nothing here yet.</p>}
      {!!shown?.length && (
        <div className="scroll">
          <table>
            <thead><tr><th>Action</th><th>Wallet</th><th className="num">Amount</th><th>Reference</th><th>Receipt</th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}><td>{r.what}</td><td>{r.who}</td><td className="num">{kes(r.amount)}</td><td>{r.ref ?? ""}</td><td><TxLink hash={r.hash} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
