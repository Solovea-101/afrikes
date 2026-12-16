import { randomBytes } from "node:crypto";
import { isAddress } from "viem";
import { failure, operatorWrite, UserError } from "@/lib/server";
import { isKenyanPhone, parseKes } from "@/lib/format";

export const maxDuration = 60;
const MAX_DEPOSIT = 1_000_000_00n;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * SIMULATED M-Pesa payment. In production this would be the payment provider's
 * signed callback. Here the payment always succeeds, then is recorded on-chain.
 * The contract itself refuses wallets that are not approved partners.
 */
export async function POST(req: Request) {
  try {
    const { partner, amount, phone } = await req.json().catch(() => ({}));
    if (!isAddress(partner ?? "")) throw new UserError("Connect a partner wallet first.");
    if (!isKenyanPhone(String(phone ?? ""))) throw new UserError("Enter a Kenyan phone number, like 0712 345 678.");
    const value = parseKes(String(amount ?? ""));
    if (!value) throw new UserError("Enter an amount in shillings, with at most 2 decimals.");
    if (value > MAX_DEPOSIT) throw new UserError("The most you can deposit at once is 1,000,000 KES.");

    const paymentRef = "SIM" + [...randomBytes(9)].map((b) => ALPHABET[b % 32]).join("");
    const hash = await operatorWrite({ functionName: "confirmDeposit", args: [partner, value, paymentRef] });
    return Response.json({ paymentRef, hash });
  } catch (e) {
    return failure(e);
  }
}
