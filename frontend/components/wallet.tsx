"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createWalletClient, custom, numberToHex, type Address, type Hash } from "viem";
import { abi } from "@/lib/abi";
import { clientFor, findNet, NETWORKS, type Client, type Net, type NetKey } from "@/lib/chain";
import { explain } from "@/lib/format";

declare global { interface Window { ethereum?: any } }

export type Chain = { supply: bigint; reserve: bigint; pool: bigint; paused: boolean; faucetAmount: bigint; cooldown: number; owner: Address; approvals: boolean };
export type Mine = { balance: bigint; credit: bigint; gas: bigint; partner: boolean; frozen: boolean; admin: boolean; approver: boolean };
type WriteName = "transfer" | "mint" | "redeem" | "claimFaucet" | "setPartner" | "freeze" | "pause" | "unpause" | "requestMint" | "approveMint";

type Ctx = {
  net: Net; client: Client; setNet: (key: NetKey) => void;
  /** Goes up after each of your transactions, so lists know to reload. */
  version: number;
  account: Address | null; chain: Chain | null; mine: Mine | null; offline: boolean; walletError: string;
  connect: () => Promise<void>; refresh: () => Promise<void>;
  write: (functionName: WriteName, args?: any[]) => Promise<Hash>;
};
const WalletContext = createContext<Ctx>(null as any);
export const useWallet = () => useContext(WalletContext);

async function switchWallet(net: Net) {
  const chainId = numberToHex(net.chain.id);
  const eth = window.ethereum;
  if ((await eth.request({ method: "eth_chainId" })) === chainId) return;
  try {
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
  } catch (e: any) {
    if (e?.code === 4001) throw new Error(`Switch your wallet to ${net.label} to continue.`);
    await eth.request({
      method: "wallet_addEthereumChain",
      params: [{
        chainId, chainName: net.chain.name, nativeCurrency: net.chain.nativeCurrency,
        rpcUrls: [net.rpc], blockExplorerUrls: [net.explorer],
      }],
    });
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [net, pickNet] = useState<Net>(NETWORKS[0]);
  const [version, setVersion] = useState(0);
  const client = clientFor(net);
  const current = useRef(""); // ignores answers for a network or wallet you have left
  const [account, setAccount] = useState<Address | null>(null);
  const [chain, setChain] = useState<Chain | null>(null);
  const [mine, setMine] = useState<Mine | null>(null);
  const [offline, setOffline] = useState(false);
  const [walletError, setWalletError] = useState("");

  const refresh = useCallback(async () => {
    if (!net.contract) return;
    const key = `${net.key}:${account}`;
    const read = (functionName: any, args: any = []) =>
      client.readContract({ address: net.contract!, abi, functionName, args } as any) as Promise<any>;
    try {
      const [supply, reserve, pool, paused, faucetAmount, cooldown, owner, approvals] = await Promise.all([
        read("totalSupply"), read("reserve"), read("balanceOf", [net.contract]), read("paused"),
        read("faucetAmount"), read("faucetCooldown"), read("owner"),
        read("mintRequestCount").then(() => true, () => false), // false when the contract has no two-approver minting
      ]);
      if (current.current !== key) return;
      setChain({ supply, reserve, pool, paused, faucetAmount, cooldown: Number(cooldown), owner, approvals });
      if (account) {
        const [balance, credit, partner, frozen, gas, approver] = await Promise.all([
          read("balanceOf", [account]), read("mintingCredit", [account]), read("partners", [account]),
          read("frozen", [account]), client.getBalance({ address: account }),
          approvals ? read("isApprover", [account]).catch(() => false) : false,
        ]);
        if (current.current !== key) return;
        setMine({ balance, credit, gas, partner, frozen, admin: owner.toLowerCase() === account.toLowerCase(), approver });
      }
      setOffline(false);
    } catch {
      if (current.current === key) setOffline(true);
    }
  }, [account, net, client]);

  useEffect(() => setChain(null), [net]);

  useEffect(() => {
    current.current = `${net.key}:${account}`;
    setMine(null);
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh, net, account]);

  const setNet = useCallback((key: NetKey) => {
    const next = findNet(key);
    if (!next) return;
    pickNet(next);
    setOffline(false);
    try { localStorage.setItem("afrikes-net", key); } catch {}
  }, []);
  useEffect(() => {
    try { const saved = findNet(localStorage.getItem("afrikes-net")); if (saved) pickNet(saved); } catch {}
  }, []);

  useEffect(() => {
    const eth = window.ethereum;
    if (!eth) return;
    const onAccounts = (a: Address[]) => setAccount(a[0] ?? null);
    eth.request({ method: "eth_accounts" }).then(onAccounts).catch(() => {});
    eth.on?.("accountsChanged", onAccounts);
    return () => eth.removeListener?.("accountsChanged", onAccounts);
  }, []);

  const connect = useCallback(async () => {
    setWalletError("");
    if (!window.ethereum) {
      setWalletError("No wallet found. Install MetaMask or Coinbase Wallet in this browser, then reload. On Arc you can still use the faucet without one.");
      return;
    }
    try {
      const [a] = await window.ethereum.request({ method: "eth_requestAccounts" });
      setAccount(a);
      await switchWallet(net);
    } catch (e: any) {
      setWalletError(e?.code === 4001 ? "You cancelled the connection in your wallet." : explain(e));
    }
  }, [net]);

  const write = useCallback(async (functionName: WriteName, args: any[] = []) => {
    if (!net.contract) throw new Error("The AfriKES contract address is not set yet.");
    if (!account) throw new Error("Connect your wallet first.");
    // Ask the contract first, so a refusal shows its real reason and costs nothing.
    const { request } = await client.simulateContract({ address: net.contract, abi, functionName, args, account } as any);
    await switchWallet(net);
    const wallet = createWalletClient({ account, chain: net.chain, transport: custom(window.ethereum) });
    const hash = await wallet.writeContract(request as any);
    const receipt = await client.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") throw new Error("The network rejected this transaction. Nothing moved.");
    await refresh();
    setVersion((v) => v + 1);
    return hash;
  }, [account, refresh, net, client]);

  const value = useMemo(
    () => ({ net, client, setNet, version, account, chain, mine, offline, walletError, connect, refresh, write }),
    [net, client, setNet, version, account, chain, mine, offline, walletError, connect, refresh, write],
  );
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}
