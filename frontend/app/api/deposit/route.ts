import { randomBytes } from "node:crypto";
import { isAddress } from "viem";
import { abi } from "@/lib/abi";
import { callBackend, failure, onlyArc, UserError } from "@/lib/backend";
import { clientFor, NETWORKS } from "@/lib/chain";
import { isKenyanPhone, parseKes } from "@/lib/format";

export const maxDuration = 60;
const MAX_DEPOSIT = 1_000_000_00n;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** SIMULATED M-Pesa payment. Always succeeds, then the backend records it in the reserve. The phone number is not stored. */
export async function POST(req: Request) {
  try {
    const { partner, amount, phone, chainId } = await req.json().catch(() => ({}));
    onlyArc(chainId);
    if (!isAddress(partner ?? "")) throw new UserError("Connect a partner wallet first.");
    if (!isKenyanPhone(String(phone ?? ""))) throw new UserError("Enter a Kenyan phone number, like 0712 345 678.");
    const text = String(amount ?? "").replace(/,/g, "").trim();
    const value = parseKes(text);
    if (!value) throw new UserError("Enter an amount in shillings, with at most 2 decimals.");
    if (value > MAX_DEPOSIT) throw new UserError("The most you can deposit at once is 1,000,000 KES.");

    const net = NETWORKS[0];
    if (!net.contract) throw new UserError("The AfriKES contract address is not set yet.");
    const approved = await clientFor(net).readContract({ address: net.contract, abi, functionName: "partners", args: [partner] });
    if (!approved) throw new UserError("This wallet is not an approved partner, so it cannot pay in.");

    const paymentRef = "SIM" + [...randomBytes(9)].map((b) => ALPHABET[b % 32]).join("");
    const hash = await callBackend("/api/admin/deposits/confirm", { partner, amount: text, reference: paymentRef });
    return Response.json({ paymentRef, hash });
  } catch (e) {
    return failure(e);
  }
}
