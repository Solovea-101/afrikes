import { isAddress } from "viem";
import { abi } from "@/lib/abi";
import { callBackend, failure, onlyArc, UserError } from "@/lib/backend";
import { clientFor, NETWORKS } from "@/lib/chain";

export const maxDuration = 60;

/** Asks the backend to send test AfriKES to any address. The contract enforces the amount and cooldown. */
export async function POST(req: Request) {
  try {
    const { address, chainId } = await req.json().catch(() => ({}));
    onlyArc(chainId);
    if (!isAddress(address ?? "")) throw new UserError("That is not a valid wallet address. It starts with 0x and has 42 characters.");
    const net = NETWORKS[0];
    if (!net.contract) throw new UserError("The AfriKES contract address is not set yet.");
    // Ask the contract first, so a refusal shows its real reason and costs no gas.
    await clientFor(net).simulateContract({ address: net.contract, abi, functionName: "claimFaucet", args: [address] });
    return Response.json({ hash: await callBackend("/api/faucet/claim", { recipient: address }) });
  } catch (e) {
    return failure(e);
  }
}
