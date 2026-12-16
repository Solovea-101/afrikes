import "server-only";
import { createPublicClient, createWalletClient, type Address, type Hash } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { abi } from "../../frontend/lib/abi";
import { arcTestnet, CONTRACT, transport } from "../../frontend/lib/chain";
import { explain } from "../../frontend/lib/format";

export const publicClient = createPublicClient({ chain: arcTestnet, transport });

/** An error whose message is safe to show to users. */
export class UserError extends Error {}

export function contractAddress(): Address {
  if (!CONTRACT) throw new UserError("The AfriKES contract address is not set on the server.");
  return CONTRACT;
}

function operator() {
  const key = process.env.OPERATOR_PRIVATE_KEY?.trim();
  if (!key) throw new UserError("The server wallet is not set up yet.");
  const hex = (key.startsWith("0x") ? key : `0x${key}`) as `0x${string}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(hex)) throw new UserError("The server wallet is not set up correctly.");
  return createWalletClient({ account: privateKeyToAccount(hex), chain: arcTestnet, transport });
}

// One transaction at a time, so two judges claiming together do not collide on a nonce.
let queue: Promise<unknown> = Promise.resolve();
function inOrder<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => {});
  return run;
}

async function confirmed(hash: Hash) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 45_000 });
  if (receipt.status !== "success") throw new UserError("The network rejected this transaction. Try again.");
  return hash;
}

export function operatorWrite(call: { functionName: "confirmDeposit" | "claimFaucet"; args: any }) {
  return inOrder(async () => {
    const wallet = operator();
    const { request } = await publicClient.simulateContract({
      address: contractAddress(), abi, account: wallet.account, ...call,
    } as any);
    return confirmed(await wallet.writeContract(request as any));
  });
}

export function sendGas(to: Address, value: bigint) {
  return inOrder(async () => confirmed(await operator().sendTransaction({ to, value })));
}

export function failure(e: unknown) {
  if (!(e instanceof UserError)) console.error(e instanceof Error ? e.message : e);
  return Response.json({ error: explain(e) }, { status: 400 });
}
