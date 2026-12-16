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
4. **Redeem:** tokens are burned, the reserve falls by the same amount, and a simulated receipt is issued.
5. **Faucet:** 1,000 AfriKES per wallet every 2 hours, from a pool that is already backed by the reserve.

The contract owner can pause the token, freeze a wallet, and approve or remove partners.
The wallet that deploys the contract is its owner, its first partner and the reserve operator.

## Run it
Run everything from this top folder.
```
npm install
npm test                              # contract tests
cp backend/.env.example backend/.env  # server settings, test-only wallet
npm run deploy:arc                    # prints the contract address
                                      # put it in backend/.env as AFRIKES_ADDRESS
npm run seed:faucet                   # fills the faucet
npm run backend                       # server on http://localhost:4000

cp .env.example .env                  # app settings, with the same address and ADMIN_API_KEY
npm run dev                           # app on http://localhost:3000, in a second terminal
```

## Layout
```
frontend/
  app/             pages and styling
  app/api/         pass deposits and faucet claims to the server, keeping the admin key private
  components/      shared interface pieces and wallet connection
  lib/             contract ABI, network settings, events, messages
backend/
  contracts/       the AfriKES token
  scripts/         compile, deploy, fill the faucet
  test/            contract tests
  server.js        REST server
```
**If a contract function, event or error changes, update `frontend/lib/abi.ts` too.**

The app uses two server routes: `POST /api/admin/deposits/confirm` and `POST /api/faucet/claim`.
It reads balances, history and receipts straight from the blockchain, and users sign mint, send and redeem in their own wallets.

## Put it online
- **App:** on Vercel, set Root Directory to `frontend` and add the values from `.env`.
- **Server:** `backend/server.js` runs all the time, so host it separately and set the app's `BACKEND_URL` to its address. Always set `ADMIN_API_KEY`: without it, anyone can confirm deposits and mint.

## Optional features
- **Receipts and payment links:** `/receipt/<transaction>` can be printed or shared. `/receive` shows a QR code that fills in the Send screen.
- **Two approvers to mint:** `/approvals` appears only if the contract has the two-approver functions in `frontend/lib/abi.ts`. The current contract does not.
- **BNB Testnet:** the network switch appears once `NEXT_PUBLIC_BNB_ADDRESS` is set. Deposits and the paste-an-address faucet stay on Arc until the server supports BNB.

## Prototype limits
Deposits are confirmed by one trusted server wallet, and the app lets anyone simulate a payment for an approved partner.
Production would need signed payment-provider callbacks, independent reserve audits and more than one approver.
