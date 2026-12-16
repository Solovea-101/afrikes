require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

const privateKey = process.env.OPERATOR_PRIVATE_KEY || process.env.DEPLOYER_PRIVATE_KEY;

module.exports = {
  solidity: "0.8.26",
  networks: {
    hardhat: {},
    arc: {
      url: process.env.ARC_RPC_URL || "https://rpc.testnet.arc.io",
      chainId: 5042002,
      accounts: privateKey ? [privateKey] : []
    }
  }
};
