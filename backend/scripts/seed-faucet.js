require("dotenv").config();
const {
  createPublicClient,
  createWalletClient,
  http,
  parseUnits,
  keccak256,
  toBytes,
  defineChain
} = require("viem");
const { privateKeyToAccount } = require("viem/accounts");
const abi = require("../backend/abi");

const chain = defineChain({
  id: 5042002,
  name: "Arc Testnet",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 6 },
  rpcUrls: { default: { http: [process.env.ARC_RPC_URL || "https://rpc.testnet.arc.io"] } }
});

function required(name) {
  if (!process.env[name]) throw new Error(`Missing ${name} in .env`);
  return process.env[name];
}

async function wait(publicClient, hash) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`Transaction reverted: ${hash}`);
  console.log(`confirmed ${hash}`);
}

async function main() {
  const account = privateKeyToAccount(required("OPERATOR_PRIVATE_KEY"));
  const address = required("AFRIKES_ADDRESS");
  const rpcUrl = process.env.ARC_RPC_URL || "https://rpc.testnet.arc.io";
  const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
  const walletClient = createWalletClient({ account, chain, transport: http(rpcUrl) });
  const pool = parseUnits(process.env.FAUCET_POOL_AFKES || "100000", 2);
  const reference = keccak256(toBytes(`FAUCET-${Date.now()}`));

  const depositHash = await walletClient.writeContract({
    address,
    abi,
    functionName: "confirmDeposit",
    args: [account.address, pool, reference]
  });
  await wait(publicClient, depositHash);

  const mintHash = await walletClient.writeContract({
    address,
    abi,
    functionName: "mint",
    args: [pool]
  });
  await wait(publicClient, mintHash);

  const transferHash = await walletClient.writeContract({
    address,
    abi,
    functionName: "transfer",
    args: [address, pool]
  });
  await wait(publicClient, transferHash);

  console.log(`Faucet pool seeded with ${process.env.FAUCET_POOL_AFKES || "100000"} AfriKES`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
