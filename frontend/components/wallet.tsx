"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createPublicClient, createWalletClient, custom, numberToHex, zeroHash, type Address, type Hash } from "viem";
import { abi } from "@backend/shared/abi";
import { arcTestnet, CONTRACT, EXPLORER, RPC_URL, transport } from "@backend/shared/chain";
import { explain } from "@backend/shared/format";

declare global { interface Window { ethereum?: any } }

export const client = createPublicClient({ chain: arcTestnet, transport });

export type Chain = { supply: bigint; reserve: bigint; pool: bigint; paused: boolean; partners: readonly Address[] };
export type Mine = { balance: bigint; credit: bigint; gas: bigint; partner: boolean; frozen: boolean; admin: boolean };
type WriteName = "transfer" | "mint" | "redeem" | "claimFaucet" | "setPartner" | "setFrozen" | "pause" | "unpause";

type Ctx = {
  account: Address | null; chain: Chain | null; mine: Mine | null; offline: boolean; walletError: string;
  connect: () => Promise<void>; refresh: () => Promise<void>;
  write: (functionName: WriteName, args?: any[]) => Promise<Hash>;
};
const WalletContext = createContext<Ctx>(null as any);
export const useWallet = () => useContext(WalletContext);

async function switchToArc() {
  const chainId = numberToHex(arcTestnet.id);
  const eth = window.ethereum;
  if ((await eth.request({ method: "eth_chainId" })) === chainId) return;
  try {
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
  } catch (e: any) {
    if (e?.code === 4001) throw new Error("Switch your wallet to Arc Testnet to continue.");
    await eth.request({
      method: "wallet_addEthereumChain",
      params: [{
        chainId, chainName: arcTestnet.name, nativeCurrency: arcTestnet.nativeCurrency,
        rpcUrls: [RPC_URL], blockExplorerUrls: [EXPLORER],
      }],
    });
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Address | null>(null);
  const [chain, setChain] = useState<Chain | null>(null);
  const [mine, setMine] = useState<Mine | null>(null);
  const [offline, setOffline] = useState(false);
  const [walletError, setWalletError] = useState("");

  const refresh = useCallback(async () => {
    if (!CONTRACT) return;
    const read = (functionName: any, args: any = []) =>
      client.readContract({ address: CONTRACT!, abi, functionName, args } as any) as Promise<any>;
    try {
      const [supply, reserve, pool, paused, partners] = await Promise.all([
        read("totalSupply"), read("reserve"), read("mintCredit", [CONTRACT]), read("paused"), read("partners"),
      ]);
      setChain({ supply, reserve, pool, paused, partners });
      if (account) {
        const [balance, credit, partner, frozen, admin, gas] = await Promise.all([
          read("balanceOf", [account]), read("mintCredit", [account]), read("isPartner", [account]),
          read("isFrozen", [account]), read("hasRole", [zeroHash, account]), client.getBalance({ address: account }),
        ]);
        setMine({ balance, credit, gas, partner, frozen, admin });
      }
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [account]);

  useEffect(() => {
    setMine(null);
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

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
      setWalletError("No wallet found. Install MetaMask or Coinbase Wallet in this browser, then reload. You can still use the faucet without one.");
      return;
    }
    try {
      const [a] = await window.ethereum.request({ method: "eth_requestAccounts" });
      setAccount(a);
      await switchToArc();
    } catch (e: any) {
      setWalletError(e?.code === 4001 ? "You cancelled the connection in your wallet." : explain(e));
    }
  }, []);

  const write = useCallback(async (functionName: WriteName, args: any[] = []) => {
    if (!CONTRACT) throw new Error("The AfriKES contract address is not set yet.");
    if (!account) throw new Error("Connect your wallet first.");
    // Ask the contract first, so a refusal shows its real reason and costs nothing.
    const { request } = await client.simulateContract({ address: CONTRACT, abi, functionName, args, account } as any);
    await switchToArc();
    const wallet = createWalletClient({ account, chain: arcTestnet, transport: custom(window.ethereum) });
    const hash = await wallet.writeContract(request as any);
    const receipt = await client.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") throw new Error("The network rejected this transaction. Nothing moved.");
    await refresh();
    return hash;
  }, [account, refresh]);

  const value = useMemo(
    () => ({ account, chain, mine, offline, walletError, connect, refresh, write }),
    [account, chain, mine, offline, walletError, connect, refresh, write],
  );
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}
