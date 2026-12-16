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

## Run it
```
npm install
npm test                  # contract tests
cp .env.example .env      # fill in, using test-only wallets
npm run deploy:arc        # prints the contract address and deploy block for .env
npm run dev
```

## Layout
- Frontend: `app/` pages, `components/`, `lib/`
- Backend: `contracts/`, `test/`, `scripts/`, `app/api/`, `lib/server.ts`

The frontend depends on the backend only through `lib/abi.ts` and these routes. Errors return `{ error }`.

| Route | Send | Get back |
|---|---|---|
| `POST /api/deposit` | `{ partner, amount, phone }` | `{ paymentRef, hash }` |
| `POST /api/faucet` | `{ address }` | `{ hash, gasSent }` |
| `POST /api/payout` | `{ hash, phone }` | `{ receipt, amount, payoutRef }`, amount in cents |

## Prototype limits
Deposits are confirmed by one trusted server wallet. Production would need signed
payment-provider callbacks, independent reserve audits and more than one approver.
