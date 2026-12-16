import { zeroAddress, type Address } from "viem";
import { abi } from "./abi";
import { clientFor, type Net } from "./chain";
import { short } from "./format";

export type Row = {
  id: string; block: bigint; index: number; what: string; who: string; amount: bigint;
  ref?: string; hash: string; wallets: string[]; details: [string, string][];
};

const SPAN = 9000n; // public endpoints refuse ranges above 10,000 blocks
const MAX_CALLS = 20;

/** Loads contract events, newest blocks first. `complete` is false if older ones were left out. */
export async function loadEvents(net: Net, eventName?: "WalletFrozen") {
  const client = clientFor(net);
  const latest = await client.getBlockNumber({ cacheTime: 0 });
  const ranges: [bigint, bigint][] = [];
  let complete = false;
  for (let to = latest; ranges.length < MAX_CALLS; to -= SPAN + 1n) {
    const from = to > net.deployBlock + SPAN ? to - SPAN : net.deployBlock;
    ranges.push([from, to]);
    if (from === net.deployBlock) { complete = true; break; }
  }
  const logs = (await Promise.all(ranges.map(([fromBlock, toBlock]) =>
    client.getContractEvents({ address: net.contract!, abi, eventName, fromBlock, toBlock } as any)))).flat() as any[];
  return { logs, complete };
}

/** Turns one contract event into a line people can read, or null if it is not a token action. */
export function toRow(l: any, contract: Address): Row | null {
  const a = l.args;
  const row = (what: string, who: string, amount: bigint, details: [string, string][], ref?: string): Row => ({
    id: `${l.transactionHash}-${l.logIndex}`, block: l.blockNumber, index: l.logIndex, what, who, amount, ref,
    hash: l.transactionHash, details, wallets: details.map(([, w]) => w.toLowerCase()),
  });
  switch (l.eventName) {
    case "DepositConfirmed": {
      const pool = a.partner.toLowerCase() === contract.toLowerCase();
      return row("Paid in", pool ? "Faucet pool" : short(a.partner), a.amount, [[pool ? "Faucet pool" : "Partner", a.partner]], a.paymentRef);
    }
    case "Minted": return row("Minted", short(a.partner), a.amount, [["Partner", a.partner]]);
    case "Redeemed": return row("Redeemed", short(a.holder), a.amount, [["Holder", a.holder]], a.payoutRef);
    case "FaucetClaimed": return row("Faucet", short(a.to), a.amount, [["To", a.to]]);
    case "Transfer":
      if (a.from === zeroAddress || a.to === zeroAddress) return null; // listed as a mint or redeem
      return row("Sent", `${short(a.from)} to ${short(a.to)}`, a.value, [["From", a.from], ["To", a.to]]);
    default: return null;
  }
}

export async function loadHistory(net: Net) {
  const { logs, complete } = await loadEvents(net);
  const rows = logs.map((l) => toRow(l, net.contract!)).filter((r): r is Row => !!r)
    .sort((x, y) => (x.block === y.block ? y.index - x.index : x.block > y.block ? -1 : 1));
  return { rows, complete };
}

/** Wallets frozen right now: candidates from events, each confirmed with the contract. */
export async function loadFrozen(net: Net) {
  const { logs, complete } = await loadEvents(net, "WalletFrozen");
  const seen = [...new Set(logs.map((l) => l.args.wallet as Address))];
  const frozen = await Promise.all(seen.map((w) =>
    clientFor(net).readContract({ address: net.contract!, abi, functionName: "isFrozen", args: [w] })));
  return { wallets: seen.filter((_, i) => frozen[i]), complete };
}
