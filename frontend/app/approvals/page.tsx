"use client";
import { useCallback, useEffect, useState } from "react";
import type { Address } from "viem";
import { Field, NeedWallet, onSubmit, Reserve, useAction } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { abi } from "@/lib/abi";
import { kes, parseKes, short } from "@/lib/format";

type Request = { id: bigint; partner: Address; amount: bigint; approvals: number; executed: boolean; byMe: boolean };
const NEEDED = 2;
const SHOWN = 30;

export default function Approvals() {
  const { net, client, chain, mine, account, version, write } = useWallet();
  const [list, setList] = useState<Request[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [amount, setAmount] = useState("");
  const ask = useAction();
  const approve = useAction();
  const supported = chain?.approvals;

  const load = useCallback(async (): Promise<Request[]> => {
    const base = { address: net.contract!, abi } as const;
    const count = Number(await client.readContract({ ...base, functionName: "mintRequestCount" }));
    const ids = Array.from({ length: Math.min(count, SHOWN) }, (_, i) => BigInt(count - 1 - i));
    return Promise.all(ids.map(async (id) => {
      const [[partner, amt, approvals, executed], byMe] = await Promise.all([
        client.readContract({ ...base, functionName: "mintRequests", args: [id] }),
        account ? client.readContract({ ...base, functionName: "hasApproved", args: [id, account] }) : false,
      ]);
      return { id, partner, amount: amt, approvals: Number(approvals), executed, byMe };
    }));
  }, [net, client, account]);

  useEffect(() => {
    if (!supported) return;
    let live = true;
    const go = () => load().then((r) => { if (live) { setList(r); setFailed(false); } }).catch(() => { if (live) setFailed(true); });
    go();
    const t = setInterval(go, 5000);
    return () => { live = false; clearInterval(t); };
  }, [load, supported, version]);

  const request = () => ask.run("Confirm in your wallet…", async () => {
    const v = parseKes(amount);
    if (!v) throw new Error("Enter an amount with at most 2 decimals.");
    const hash = await write("requestMint", [v]);
    setAmount("");
    return { text: <>Requested {kes(v)} AfriKES. It is minted once two approvers agree.</>, hash, receipt: false };
  });
  const sign = (r: Request) => approve.run("Confirm in your wallet…", async () => {
    const hash = await write("approveMint", [r.id]);
    const [, , , executed] = await client.readContract({ address: net.contract!, abi, functionName: "mintRequests", args: [r.id] });
    return executed
      ? { hash, text: <>Approved. {kes(r.amount)} AfriKES was minted to {short(r.partner)}.</> }
      : { hash, receipt: false, text: <>Approved. One more approver is needed.</> };
  });

  if (chain && !supported) return (
    <>
      <h1>Mint approvals</h1>
      <p className="banner">The contract on {net.label} does not support two-approver minting yet. Partners mint directly against their recorded deposits.</p>
    </>
  );
  return (
    <>
      <h1>Mint approvals</h1>
      <p>A partner asks to mint, and two different approvers must agree before any AfriKES is created.</p>
      <NeedWallet>
        {mine?.partner && (
          <form className="panel" onSubmit={onSubmit(request)}>
            <h2>Request a mint</h2>
            <p>Paid in and ready to mint: <b>{kes(mine.credit)} KES</b></p>
            <Field id="request-amount" label="Amount in AfriKES" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <button disabled={ask.busy}>Request mint</button>
            {ask.status}
          </form>
        )}
        {mine && !mine.approver && <p>This wallet is not an approver, so it can view requests but not approve them.</p>}
        {approve.status}
        {failed && <p className="bad" role="status">Could not load requests. Retrying.</p>}
        {!list && !failed && <p>Loading requests…</p>}
        {list?.length === 0 && <p>No mint requests yet.</p>}
        <ul className="requests">
          {list?.map((r) => {
            const own = r.partner.toLowerCase() === account?.toLowerCase();
            return (
              <li key={r.id.toString()} className="panel">
                <h2>{kes(r.amount)} AfriKES</h2>
                <p>Request {r.id.toString()}, from {short(r.partner)}</p>
                <div className="votes" role="img" aria-label={`${r.approvals} of ${NEEDED} approvals`}>
                  {Array.from({ length: NEEDED }, (_, i) => <i key={i} className={i < r.approvals ? "on" : ""} />)}
                </div>
                <p><b>{r.executed ? "Minted" : `${r.approvals} of ${NEEDED} approvals`}</b></p>
                {mine?.approver && !r.executed && (
                  r.byMe ? <p>You approved this.</p>
                    : own ? <p>You made this request, so someone else must approve it.</p>
                      : <button disabled={approve.busy} onClick={() => sign(r)}>Approve</button>
                )}
              </li>
            );
          })}
        </ul>
      </NeedWallet>
      <Reserve />
    </>
  );
}
