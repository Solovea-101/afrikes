import { isHash, parseEventLogs } from "viem";
import { abi } from "@/lib/abi";
import { isKenyanPhone } from "@/lib/format";
import { contractAddress, failure, publicClient, UserError } from "@/lib/server";

export const maxDuration = 60;

/**
 * SIMULATED M-Pesa payout. The amount comes from the on-chain burn, never from the
 * browser. The receipt code is derived from the transaction, so asking twice
 * returns the same payout instead of a second one. The phone number is not stored.
 */
export async function POST(req: Request) {
  try {
    const { hash, phone } = await req.json().catch(() => ({}));
    if (!isHash(hash ?? "")) throw new UserError("That is not a valid transaction.");
    if (!isKenyanPhone(String(phone ?? ""))) throw new UserError("Enter a Kenyan phone number, like 0712 345 678.");

    const address = contractAddress();
    const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 45_000 });
    const [burn] = parseEventLogs({ abi, eventName: "Redeemed", logs: receipt.logs })
      .filter((l) => l.address.toLowerCase() === address.toLowerCase());
    if (receipt.status !== "success" || !burn) throw new UserError("No redeemed AfriKES found in that transaction.");

    return Response.json({
      receipt: "SIM" + hash.slice(2, 11).toUpperCase(),
      amount: burn.args.amount.toString(),
      payoutRef: burn.args.payoutRef,
    });
  } catch (e) {
    return failure(e);
  }
}
