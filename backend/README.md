# AfriKES backend

This folder contains the AfriKES Solidity contract, Hardhat deployment and tests, and the Express REST server that connects to Arc Testnet with viem.

## Run it

```bash
cd backend
npm install
cp .env.example .env
npm test
npm run deploy:arc
npm run seed:faucet
npm run backend
```

The frontend can call the REST server at `http://localhost:4000`. The server reads the blockchain through Arc RPC, submits operator transactions with the test-only operator wallet, and prepares user transaction calldata for MetaMask. Never put a private key in the frontend or commit `.env`.

See the repository README for the full API examples and Arc Testnet setup.
