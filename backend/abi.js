module.exports = [
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "account", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "decimals", stateMutability: "view", inputs: [], outputs: [{ type: "uint8" }] },
  { type: "function", name: "totalSupply", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "reserve", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "paused", stateMutability: "view", inputs: [], outputs: [{ type: "bool" }] },
  { type: "function", name: "mintingCredit", stateMutability: "view", inputs: [{ name: "account", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "confirmDeposit", stateMutability: "nonpayable", inputs: [{ name: "partner", type: "address" }, { name: "amount", type: "uint256" }, { name: "reference", type: "bytes32" }], outputs: [] },
  { type: "function", name: "mintTo", stateMutability: "nonpayable", inputs: [{ name: "recipient", type: "address" }, { name: "amount", type: "uint256" }], outputs: [] },
  { type: "function", name: "mint", stateMutability: "nonpayable", inputs: [{ name: "amount", type: "uint256" }], outputs: [] },
  { type: "function", name: "redeem", stateMutability: "nonpayable", inputs: [{ name: "amount", type: "uint256" }, { name: "payoutReference", type: "bytes32" }], outputs: [] },
  { type: "function", name: "claimFaucet", stateMutability: "nonpayable", inputs: [{ name: "recipient", type: "address" }], outputs: [] },
  { type: "function", name: "transfer", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bool" }] },
  { type: "event", name: "AfriKESRedeemed", anonymous: false, inputs: [{ indexed: true, name: "account", type: "address" }, { indexed: false, name: "amount", type: "uint256" }, { indexed: true, name: "payoutReference", type: "bytes32" }] },
  { type: "event", name: "FaucetClaimed", anonymous: false, inputs: [{ indexed: true, name: "recipient", type: "address" }, { indexed: false, name: "amount", type: "uint256" }] }
];
