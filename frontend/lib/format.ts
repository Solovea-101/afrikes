import { BaseError, ContractFunctionRevertedError, formatUnits, parseUnits } from "viem";

export const kes = (v: bigint) =>
  Number(formatUnits(v, 2)).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Parses shillings with at most 2 decimals. Returns null when the text is not a positive amount. */
export function parseKes(text: string): bigint | null {
  const t = text.replace(/,/g, "").trim();
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(t)) return null;
  const v = parseUnits(t, 2);
  return v > 0n ? v : null;
}

export const isKenyanPhone = (p: string) => /^(?:\+?254|0)[17]\d{8}$/.test(p.replace(/\s/g, ""));
export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

/** Turns wallet and contract errors into a sentence a non-technical person can act on. */
export function explain(e: unknown): string {
  if (e instanceof BaseError) {
    const r = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (r instanceof ContractFunctionRevertedError && r.data) {
      const a = (r.data.args ?? []) as readonly any[];
      switch (r.data.errorName) {
        case "NotPartner": return "This wallet is not an approved partner, so it cannot mint.";
        case "NotEnoughDeposited":
          return `Refused by the contract: you asked for ${kes(a[0])} AfriKES but only ${kes(a[1])} KES is paid in and unminted.`;
        case "ReserveCapExceeded": return "Refused by the contract: supply would be more than the reserve.";
        case "PaymentAlreadyUsed": return "That payment has already been counted.";
        case "FaucetCooldown":
          return `This wallet has already claimed. It can claim again at ${new Date(Number(a[0]) * 1000).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" })}.`;
        case "FaucetEmpty": return "The faucet is empty. Ask the team to top it up.";
        case "WalletIsFrozen": return "One of these wallets is frozen, so it cannot send or receive.";
        case "EnforcedPause": return "AfriKES is paused right now. Nothing can move until an admin resumes it.";
        case "ERC20InsufficientBalance": return `Not enough AfriKES. This wallet holds ${kes(a[1])}.`;
        case "AccessControlUnauthorizedAccount": return "Only the admin wallet can do that.";
        case "ZeroAmount": return "Enter an amount above zero.";
        case "ZeroAddress":
        case "ERC20InvalidReceiver": return "That address cannot be used.";
      }
    }
    if (r instanceof ContractFunctionRevertedError) return r.reason ? `Refused by the contract: ${r.reason}` : "The contract refused this action.";
    const text = `${e.shortMessage} ${e.details ?? ""}`;
    if (/reject|denied/i.test(text)) return "You cancelled this in your wallet. Nothing was sent.";
    if (/insufficient funds|exceeds the balance/i.test(text))
      return "This wallet cannot pay the network fee. On Arc, claim from our faucet first; it includes some test USDC.";
    return e.shortMessage;
  }
  return e instanceof Error ? e.message : "Something went wrong. Try again.";
}
