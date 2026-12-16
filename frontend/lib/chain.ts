import { createPublicClient, defineChain, http, isAddress, type Address, type Chain } from "viem";

export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || "https://rpc.testnet.arc.io";
export const EXPLORER = "https://explorer.testnet.arc.io";

export const arcTestnet = defineChain({
  id: 5042002,
  name: "Arc Testnet",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
  blockExplorers: { default: { name: "Arc Explorer", url: EXPLORER } },
  testnet: true,
});

export const transport = http(RPC_URL, { batch: true });

const toAddress = (text?: string): Address | null => {
  const t = (text || "").trim();
  return isAddress(t) ? t : null;
};
export const CONTRACT = toAddress(process.env.NEXT_PUBLIC_AFRIKES_ADDRESS);
export const DEPLOY_BLOCK = BigInt(process.env.NEXT_PUBLIC_DEPLOY_BLOCK || "0");

// ---------------------------------------------------------------- networks
// backend/api uses only the Arc values above. Screens use the networks below.

const BNB_RPC = process.env.NEXT_PUBLIC_BNB_RPC_URL || "https://bsc-testnet-rpc.publicnode.com";
const BNB_EXPLORER = "https://testnet.bscscan.com";

export const bnbTestnet = defineChain({
  id: 97,
  name: "BNB Smart Chain Testnet",
  nativeCurrency: { name: "Test BNB", symbol: "tBNB", decimals: 18 },
  rpcUrls: { default: { http: [BNB_RPC] } },
  blockExplorers: { default: { name: "BscScan", url: BNB_EXPLORER } },
  testnet: true,
});

export type NetKey = "arc" | "bnb";
export type Net = {
  key: NetKey; label: string; chain: Chain; rpc: string; explorer: string;
  contract: Address | null; deployBlock: bigint;
  /** Whether backend/api serves this network. Turn on for BNB once the backend supports it. */
  api: boolean;
  gasFaucet: string;
};

const ARC: Net = {
  key: "arc", label: "Arc Testnet", chain: arcTestnet, rpc: RPC_URL, explorer: EXPLORER,
  contract: CONTRACT, deployBlock: DEPLOY_BLOCK, api: true, gasFaucet: "https://faucet.circle.com",
};
const BNB: Net = {
  key: "bnb", label: "BNB Testnet", chain: bnbTestnet, rpc: BNB_RPC, explorer: BNB_EXPLORER,
  contract: toAddress(process.env.NEXT_PUBLIC_BNB_ADDRESS),
  deployBlock: BigInt(process.env.NEXT_PUBLIC_BNB_DEPLOY_BLOCK || "0"),
  api: false, gasFaucet: "https://faucet.quicknode.com/binance-smart-chain/bnb-testnet",
};

/** Arc always, and BNB only once its contract address is set. */
export const NETWORKS: Net[] = BNB.contract ? [ARC, BNB] : [ARC];
export const findNet = (key: string | null) => NETWORKS.find((n) => n.key === key);

const makeClient = (n: Net) => createPublicClient({ chain: n.chain, transport: http(n.rpc, { batch: true }) });
export type Client = ReturnType<typeof makeClient>;
const clients = new Map<NetKey, Client>();
export function clientFor(n: Net): Client {
  if (!clients.has(n.key)) clients.set(n.key, makeClient(n));
  return clients.get(n.key)!;
}

export const txUrl = (n: Net, hash: string) => `${n.explorer}/tx/${hash}`;
export const addressUrl = (n: Net, a: string) => `${n.explorer}/address/${a}`;
export const receiptPath = (n: Net, hash: string) => `/receipt/${hash}${n.key === "arc" ? "" : `?net=${n.key}`}`;
