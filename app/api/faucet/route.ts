import { isAddress, parseEther } from "viem";
import { failure, operatorWrite, publicClient, sendGas, UserError } from "@/lib/server";

export const maxDuration = 60;
const GAS_DRIP = parseEther("0.1"); // test USDC; the native token has 18 decimals
const HAS_ENOUGH_GAS = parseEther("0.05");

/** Sends 1,000 test AfriKES, plus a little test USDC so a new wallet can pay network fees. */
export async function POST(req: Request) {
  try {
    const { address } = await req.json().catch(() => ({}));
    if (!isAddress(address ?? "")) throw new UserError("That is not a valid wallet address. It starts with 0x and has 42 characters.");

    // The contract enforces the amount, cooldown and reserve backing.
    const hash = await operatorWrite({ functionName: "claimFaucet", args: [address] });

    let gasSent = false;
    try {
      if ((await publicClient.getBalance({ address })) < HAS_ENOUGH_GAS) {
        await sendGas(address, GAS_DRIP);
        gasSent = true;
      }
    } catch (e) {
      console.error("gas drip failed:", e instanceof Error ? e.message : e); // the AfriKES claim still succeeded
    }
    return Response.json({ hash, gasSent });
  } catch (e) {
    return failure(e);
  }
}
