import { explain } from "./format";

// Server side only: used by app/api. Keeps the admin key out of the browser.

/** An error whose message is safe to show to users. */
export class UserError extends Error {}

type Path = "/api/admin/deposits/confirm" | "/api/faucet/claim";

export async function callBackend(path: Path, body: Record<string, string>): Promise<string> {
  const url = (process.env.BACKEND_URL || "http://localhost:4000").replace(/\/$/, "");
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (path.startsWith("/api/admin/") && process.env.ADMIN_API_KEY) headers["x-admin-key"] = process.env.ADMIN_API_KEY;

  let res: Response;
  try {
    res = await fetch(url + path, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(55_000) });
  } catch (e) {
    if (e instanceof Error && e.name === "TimeoutError")
      throw new UserError("The network is slow and this may still go through. Check History before trying again.");
    throw new UserError("The AfriKES server is not running. Ask the team to start it.");
  }
  const data = await res.json().catch(() => null);
  if (res.status === 401) throw new UserError("The app and the server have different admin keys. Ask the team to fix this.");
  if (!res.ok || !data?.transactionHash) {
    console.error("backend", path, res.status, data?.error);
    throw new UserError(res.status === 503 ? "The AfriKES server is not set up yet." : "The server could not complete this. Try again in a moment.");
  }
  return data.transactionHash;
}

export function failure(e: unknown) {
  if (!(e instanceof UserError)) console.error(e instanceof Error ? e.message : e);
  return Response.json({ error: explain(e) }, { status: 400 });
}

export function onlyArc(chainId: unknown) {
  if (chainId !== 5042002) throw new UserError("This is only available on Arc Testnet for now.");
}
