const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("AfriKES", function () {
  async function deployed() {
    const [owner, user, other] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("AfriKES");
    const token = await Factory.deploy(1000n * 100n, 3600n);
    await token.waitForDeployment();
    return { token, owner, user, other };
  }

  it("only mints against confirmed reserve credit", async function () {
    const { token, owner, user } = await deployed();
    const amount = 10_000n;
    const ref = ethers.id("deposit-1");

    await token.confirmDeposit(owner.address, amount, ref);
    await token.mintTo(user.address, amount);

    expect(await token.balanceOf(user.address)).to.equal(amount);
    expect(await token.totalSupply()).to.equal(amount);
    expect(await token.reserve()).to.equal(amount);
    expect(await token.mintingCredit(owner.address)).to.equal(0n);

    await expect(token.mintTo(user.address, 1n)).to.be.revertedWithCustomError(token, "InsufficientMintCredit");
  });

  it("rejects a reused deposit reference", async function () {
    const { token, owner } = await deployed();
    const ref = ethers.id("same-reference");
    await token.confirmDeposit(owner.address, 100n, ref);
    await expect(token.confirmDeposit(owner.address, 100n, ref)).to.be.revertedWithCustomError(token, "ReferenceAlreadyUsed");
  });

  it("burns on redemption and lowers the reserve", async function () {
    const { token, owner, user } = await deployed();
    await token.confirmDeposit(owner.address, 1000n, ethers.id("deposit-2"));
    await token.mintTo(user.address, 1000n);
    await token.connect(user).redeem(250n, ethers.id("payout-1"));

    expect(await token.balanceOf(user.address)).to.equal(750n);
    expect(await token.totalSupply()).to.equal(750n);
    expect(await token.reserve()).to.equal(750n);
  });

  it("enforces the faucet cooldown", async function () {
    const { token, owner, user } = await deployed();
    const faucetPool = 100_000n;
    await token.confirmDeposit(owner.address, faucetPool, ethers.id("faucet-deposit"));
    await token.mint(faucetPool);
    await token.transfer(await token.getAddress(), faucetPool);
    await token.claimFaucet(user.address);

    await expect(token.claimFaucet(user.address)).to.be.revertedWithCustomError(token, "FaucetCooldown");
  });
});
