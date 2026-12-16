# AfriKES

A Kenya Shilling stablecoin prototype on Arc Testnet. 1 AfriKES is always 1 KES.
Test network only: M-Pesa payments are simulated and nothing has real value.

**How it stays worth exactly 1 KES:** every AfriKES is minted only against a recorded
shilling deposit and burned when shillings are paid out, and the contract rejects any
mint that would push supply above the reserve.

| | |
|---|---|
| Network | Arc Testnet, chain ID 5042002 |
| Contract | _add after deployment_ |
| App | _add after deployment_ |
| Faucet | _app link_ + `/faucet` |
| Team | _add names_ |

## How it works
1. **Pay in:** the operator records a partner's shilling deposit. Each payment reference counts once.
2. **Mint:** an approved partner mints up to what they paid in.
3. **Send:** a normal ERC-20 transfer, with 2 decimals (cents).
4. **Redeem:** tokens are burned, the reserve falls by the same amount, and a receipt is issued.
5. **Faucet:** 1,000 AfriKES per wallet per hour, from a pool already deposited in the reserve.

The admin can pause the token, freeze a wallet, and approve or remove partners.

## Optional features
- **Receipts and payment links:** `/receipt/<transaction>` can be printed or shared. `/receive` shows a QR code that fills in the Send screen.
- **Two approvers to mint:** `/approvals` appears only if the contract has the two-approver functions in `frontend/lib/abi.ts`. The current contract does not.
- **BNB Testnet:** the network switch appears once `NEXT_PUBLIC_BNB_ADDRESS` is set. Deposits and redemptions stay off on BNB until `backend/api/` supports it; then set `api: true` for BNB in `frontend/lib/chain.ts`.

## Run it
```
npm install
npm test                  # contract tests
cp .env.example .env      # fill in, using test-only wallets
npm run deploy:arc        # prints the contract address and deploy block for .env
npm run dev
```

## Layout
```
frontend/
  app/             pages and styling
  components/      shared interface pieces and wallet connection
  lib/             contract ABI, network settings, formatting and messages
backend/
  contracts/       the AfriKES token
  test/            contract tests
  scripts/         deployment
  api/             deposit, faucet and payout code
```
Run every command from the top folder. One `.env` there serves both sides.
`frontend/app/api/` only connects URLs to `backend/api/`, so the whole product deploys as one site.
`backend/api/` also imports from `frontend/lib/`, so there is one copy of the ABI and network settings.
**If a contract function changes, update `frontend/lib/abi.ts`. Tell each other before changing `frontend/lib/` or an API response.** Errors return `{ error }`.

On Vercel, set Root Directory to `frontend` and add the values from `.env` as environment variables.

| Route | Send | Get back |
|---|---|---|
| `POST /api/deposit` | `{ partner, amount, phone }` | `{ paymentRef, hash }` |
| `POST /api/faucet` | `{ address }` | `{ hash, gasSent }` |
| `POST /api/payout` | `{ hash, phone }` | `{ receipt, amount, payoutRef }`, amount in cents |

Every request also sends `chainId`. The backend ignores it today because it only serves Arc.

## Prototype limits
Deposits are confirmed by one trusted server wallet. Production would need signed
payment-provider callbacks, independent reserve audits and more than one approver.
