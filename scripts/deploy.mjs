// Deploys AfriKES and funds the faucet pool. Run with: npm run deploy:arc
import { readFileSync } from "node:fs";
import { createPublicClient, createWalletClient, defineChain, http, isAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const rpc = process.env.NEXT_PUBLIC_RPC_URL || "https://rpc.testnet.arc.io";
const stop = (m) => { console.error(m); process.exit(1); };
const key = process.env.OPERATOR_PRIVATE_KEY?.trim() || stop("Set OPERATOR_PRIVATE_KEY in .env");
const admin = process.env.ADMIN_ADDRESS?.trim();
const partner = process.env.PARTNER_ADDRESS?.trim() || admin;
if (!isAddress(admin ?? "")) stop("Set ADMIN_ADDRESS in .env to your MetaMask address");
if (!isAddress(partner)) stop("PARTNER_ADDRESS in .env is not a valid address");

const account = privateKeyToAccount(key.startsWith("0x") ? key : `0x${key}`);
const chain = defineChain({
  id: 5042002, name: "Arc Testnet",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
  rpcUrls: { default: { http: [rpc] } },
});
const pub = createPublicClient({ chain, transport: http(rpc) });
const wallet = createWalletClient({ account, chain, transport: http(rpc) });
const { abi, bytecode } = JSON.parse(readFileSync("artifacts/contracts/AfriKES.sol/AfriKES.json", "utf8"));

if ((await pub.getChainId()) !== chain.id) stop("This RPC is not Arc Testnet. Stopping.");
if ((await pub.getBalance({ address: account.address })) === 0n)
  stop(`Server wallet ${account.address} has no test USDC. Fund it at https://faucet.circle.com`);

const done = async (hash) => {
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "success") stop(`Transaction failed: ${hash}`);
  return r;
};
console.log("Deploying from", account.address);
const r = await done(await wallet.deployContract({ abi, bytecode, args: [admin, account.address, partner] }));
const address = r.contractAddress;
console.log("Funding the faucet pool with a simulated 1,000,000 KES deposit");
await done(await wallet.writeContract({
  address, abi, functionName: "confirmDeposit", args: [address, 1_000_000_00n, "FAUCET-POOL-1"],
}));
console.log(`
Done. Put these two lines in .env and in Vercel:

NEXT_PUBLIC_AFRIKES_ADDRESS=${address}
NEXT_PUBLIC_DEPLOY_BLOCK=${r.blockNumber}

Admin    ${admin}
Partner  ${partner}
Constructor arguments, for verifying on the explorer:
  ${admin} ${account.address} ${partner}`);
