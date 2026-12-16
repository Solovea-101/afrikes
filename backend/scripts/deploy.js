const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const decimals = 2;
  const faucetAmount = 1000n * 10n ** BigInt(decimals);
  const faucetCooldown = 2n * 60n * 60n;

  const Factory = await hre.ethers.getContractFactory("AfriKES");
  const token = await Factory.deploy(faucetAmount, faucetCooldown);
  await token.waitForDeployment();

  const address = await token.getAddress();
  const network = await hre.ethers.provider.getNetwork();
  const deployment = {
    address,
    chainId: network.chainId.toString(),
    deployer: deployer.address,
    faucetAmount: faucetAmount.toString(),
    faucetCooldown: faucetCooldown.toString()
  };

  fs.mkdirSync(path.join(__dirname, "..", "deployments"), { recursive: true });
  fs.writeFileSync(
    path.join(__dirname, "..", "deployments", `${network.chainId.toString()}.json`),
    JSON.stringify(deployment, null, 2) + "\n"
  );

  console.log(JSON.stringify(deployment, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
