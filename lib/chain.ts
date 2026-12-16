import { defineChain, http, isAddress, type Address } from "viem";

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

const raw = (process.env.NEXT_PUBLIC_AFRIKES_ADDRESS || "").trim();
export const CONTRACT: Address | null = isAddress(raw) ? raw : null;
export const DEPLOY_BLOCK = BigInt(process.env.NEXT_PUBLIC_DEPLOY_BLOCK || "0");

export const txUrl = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const addressUrl = (a: string) => `${EXPLORER}/address/${a}`;
