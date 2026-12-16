require("dotenv").config();

const express = require("express");
const cors = require("cors");
const {
  createPublicClient,
  createWalletClient,
  defineChain,
  encodeFunctionData,
  formatUnits,
  getAddress,
  http,
  isAddress,
  isHex,
  keccak256,
  parseUnits,
  toBytes
} = require("viem");
const { privateKeyToAccount } = require("viem/accounts");
const abi = require("./abi");

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || true }));
app.use(express.json({ limit: "64kb" }));

const rpcUrl = process.env.ARC_RPC_URL || "https://rpc.testnet.arc.io";
const chain = defineChain({
  id: 5042002,
  name: "Arc Testnet",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 6 },
  rpcUrls: { default: { http: [rpcUrl] } },
  blockExplorers: { default: { name: "Arc Explorer", url: "https://explorer.testnet.arc.io" } }
});

const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
const operator = process.env.OPERATOR_PRIVATE_KEY
  ? privateKeyToAccount(process.env.OPERATOR_PRIVATE_KEY)
  : null;
const walletClient = operator
  ? createWalletClient({ account: operator, chain, transport: http(rpcUrl) })
  : null;
const tokenAddress = process.env.AFRIKES_ADDRESS && isAddress(process.env.AFRIKES_ADDRESS)
  ? getAddress(process.env.AFRIKES_ADDRESS)
  : null;
const explorerUrl = "https://explorer.testnet.arc.io";
const decimals = 2;

function requireToken() {
  if (!tokenAddress) {
    const error = new Error("AFRIKES_ADDRESS is not configured");
    error.status = 503;
    throw error;
  }
}

function requireOperator() {
  if (!walletClient || !operator) {
    const error = new Error("OPERATOR_PRIVATE_KEY is not configured");
    error.status = 503;
    throw error;
  }
}

function validAddress(value, field = "address") {
  if (!isAddress(value)) {
    const error = new Error(`${field} must be a valid EVM address`);
    error.status = 400;
    throw error;
  }
  return getAddress(value);
}

function amount(value) {
  try {
    const parsed = parseUnits(String(value), decimals);
    if (parsed <= 0n) throw new Error();
    return parsed;
  } catch {
    const error = new Error(`amount must be a positive number with up to ${decimals} decimals`);
    error.status = 400;
    throw error;
  }
}

function reference(value, field = "reference") {
  if (!value || typeof value !== "string") {
    const error = new Error(`${field} is required`);
    error.status = 400;
    throw error;
  }
  return keccak256(toBytes(value));
}

function outputAmount(value) {
  return formatUnits(value, decimals);
}

function txResult(hash, receipt) {
  return {
    transactionHash: hash,
    status: receipt.status,
    blockNumber: receipt.blockNumber.toString(),
    explorerUrl: `${explorerUrl}/tx/${hash}`
  };
}

async function writeContract(functionName, args) {
  requireToken();
  requireOperator();
  const hash = await walletClient.writeContract({
    address: tokenAddress,
    abi,
    functionName,
    args
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") {
    const error = new Error("Blockchain transaction reverted");
    error.status = 422;
    throw error;
  }
  return txResult(hash, receipt);
}

function adminOnly(req, res, next) {
  const expected = process.env.ADMIN_API_KEY;
  if (expected && req.get("x-admin-key") !== expected) {
    return res.status(401).json({ error: "Missing or invalid x-admin-key" });
  }
  next();
}

app.get("/health", async (_req, res) => {
  res.json({
    ok: true,
    chainId: chain.id,
    tokenConfigured: Boolean(tokenAddress),
    operatorConfigured: Boolean(operator),
    operatorAddress: operator?.address || null
  });
});

app.get("/api/config", (_req, res) => {
  res.json({
    chainId: chain.id,
    chainName: chain.name,
    rpcUrl,
    tokenAddress,
    explorerUrl,
    decimals
  });
});

app.get("/api/state", async (_req, res, next) => {
  try {
    requireToken();
    const [reserveValue, supplyValue, paused] = await Promise.all([
      publicClient.readContract({ address: tokenAddress, abi, functionName: "reserve" }),
      publicClient.readContract({ address: tokenAddress, abi, functionName: "totalSupply" }),
      publicClient.readContract({ address: tokenAddress, abi, functionName: "paused" })
    ]);
    res.json({
      reserve: outputAmount(reserveValue),
      totalSupply: outputAmount(supplyValue),
      backed: supplyValue <= reserveValue,
      paused
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/balances/:address", async (req, res, next) => {
  try {
    requireToken();
    const address = validAddress(req.params.address);
    const [balanceValue, creditValue] = await Promise.all([
      publicClient.readContract({ address: tokenAddress, abi, functionName: "balanceOf", args: [address] }),
      publicClient.readContract({ address: tokenAddress, abi, functionName: "mintingCredit", args: [address] })
    ]);
    res.json({ address, balance: outputAmount(balanceValue), mintingCredit: outputAmount(creditValue) });
  } catch (error) {
    next(error);
  }
});

// Simulates a trusted partner receiving shillings and recording the reserve.
app.post("/api/admin/deposits/confirm", adminOnly, async (req, res, next) => {
  try {
    requireToken();
    requireOperator();
    const partner = validAddress(req.body.partner || operator.address, "partner");
    const value = amount(req.body.amount);
    const ref = reference(req.body.reference, "reference");
    res.status(201).json(await writeContract("confirmDeposit", [partner, value, ref]));
  } catch (error) {
    next(error);
  }
});

// Mints against previously confirmed credit and sends tokens to the requested wallet.
app.post("/api/admin/mint", adminOnly, async (req, res, next) => {
  try {
    const recipient = validAddress(req.body.recipient, "recipient");
    const value = amount(req.body.amount);
    res.status(201).json(await writeContract("mintTo", [recipient, value]));
  } catch (error) {
    next(error);
  }
});

// Server-sponsored AfriKES faucet. Contract cooldown still applies per recipient.
app.post("/api/faucet/claim", async (req, res, next) => {
  try {
    const recipient = validAddress(req.body.recipient, "recipient");
    res.status(201).json(await writeContract("claimFaucet", [recipient]));
  } catch (error) {
    next(error);
  }
});

// The browser wallet signs this transaction; the backend only prepares calldata.
app.post("/api/transactions/prepare", (req, res, next) => {
  try {
    requireToken();
    const operation = req.body.operation;
    let data;
    if (operation === "transfer") {
      data = encodeFunctionData({
        abi,
        functionName: "transfer",
        args: [validAddress(req.body.recipient, "recipient"), amount(req.body.amount)]
      });
    } else if (operation === "redeem") {
      data = encodeFunctionData({
        abi,
        functionName: "redeem",
        args: [amount(req.body.amount), reference(req.body.payoutReference, "payoutReference")]
      });
    } else {
      const error = new Error("operation must be transfer or redeem");
      error.status = 400;
      throw error;
    }
    res.json({ chainId: chain.id, to: tokenAddress, value: "0x0", data });
  } catch (error) {
    next(error);
  }
});

// Optional relay: frontend submits a wallet-signed raw transaction.
// The backend never receives the user's private key.
app.post("/api/transactions/broadcast", async (req, res, next) => {
  try {
    if (!isHex(req.body.serializedTransaction)) {
      const error = new Error("serializedTransaction must be a signed 0x-prefixed transaction");
      error.status = 400;
      throw error;
    }
    const hash = await publicClient.sendRawTransaction({ serializedTransaction: req.body.serializedTransaction });
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    res.json(txResult(hash, receipt));
  } catch (error) {
    next(error);
  }
});

app.get("/api/receipts/:hash", async (req, res, next) => {
  try {
    if (!isHex(req.params.hash, { strict: false })) {
      const error = new Error("Invalid transaction hash");
      error.status = 400;
      throw error;
    }
    const receipt = await publicClient.getTransactionReceipt({ hash: req.params.hash });
    res.json(txResult(req.params.hash, receipt));
  } catch (error) {
    next(error);
  }
});

app.use((error, _req, res, _next) => {
  const status = error.status || 500;
  console.error(error);
  res.status(status).json({ error: error.shortMessage || error.message || "Internal server error" });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
  console.log(`AfriKES backend listening on http://localhost:${port}`);
  console.log(`Arc RPC: ${rpcUrl}`);
  console.log(`Token: ${tokenAddress || "not configured"}`);
});
