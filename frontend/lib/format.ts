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

export const clock = (seconds: number) =>
  new Date(seconds * 1000).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" });

/** 7200 becomes "2 hours". */
export function duration(seconds: number) {
  const [n, unit] = seconds >= 3600 ? [seconds / 3600, "hour"] : [seconds / 60, "minute"];
  const r = Math.round(n * 10) / 10;
  return `${r} ${unit}${r === 1 ? "" : "s"}`;
}

/** Turns wallet and contract errors into a sentence a non-technical person can act on. */
export function explain(e: unknown): string {
  if (e instanceof BaseError) {
    const r = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (r instanceof ContractFunctionRevertedError && r.data) {
      const a = (r.data.args ?? []) as readonly any[];
      switch (r.data.errorName) {
        case "NotPartner": return "This wallet is not an approved partner, so it cannot mint.";
        case "InsufficientMintCredit": return "Refused by the contract: that is more than the shillings paid in and not yet minted.";
        case "InsufficientReserve": return "Refused by the contract: supply would be more than the reserve.";
        case "ReferenceAlreadyUsed": return "That payment has already been counted.";
        case "FaucetCooldown": return "This wallet has already claimed. Try again later.";
        case "FaucetEmpty": return "The faucet is empty. Ask the team to top it up.";
        case "FrozenWallet": return "One of these wallets is frozen, so it cannot send or receive.";
        case "EnforcedPause": return "AfriKES is paused right now. Nothing can move until an admin resumes it.";
        case "ERC20InsufficientBalance": return `Not enough AfriKES. This wallet holds ${kes(a[1])}.`;
        case "OwnableUnauthorizedAccount": return "Only the admin wallet can do that.";
        case "NotReserveOperator": return "Only a reserve operator can record deposits.";
        case "InvalidAmount": return "Enter an amount above zero.";
        case "InvalidAddress":
        case "ERC20InvalidReceiver": return "That address cannot be used.";
      }
    }
    if (r instanceof ContractFunctionRevertedError) return r.reason ? `Refused by the contract: ${r.reason}` : "The contract refused this action.";
    const text = `${e.shortMessage} ${e.details ?? ""}`;
    if (/reject|denied/i.test(text)) return "You cancelled this in your wallet. Nothing was sent.";
    if (/insufficient funds|exceeds the balance/i.test(text))
      return "This wallet cannot pay the network fee. On Arc, get free test USDC at faucet.circle.com.";
    return e.shortMessage;
  }
  return e instanceof Error ? e.message : "Something went wrong. Try again.";
}
