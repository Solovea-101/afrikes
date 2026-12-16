import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { network } from "hardhat";
import { zeroAddress } from "viem";

const { viem, networkHelpers } = await network.connect();
const kes = (n: number) => BigInt(Math.round(n * 100));

describe("AfriKES", () => {
  let c: any, admin: any, operator: any, partner: any, alice: any, bob: any;
  const as = (w: any) => ({ account: w.account });
  const fails = (p: Promise<any>, name: string) => viem.assertions.revertWithCustomError(p, c, name);
  const capHolds = async () => assert.ok((await c.read.totalSupply()) <= (await c.read.reserve()));

  beforeEach(async () => {
    [admin, operator, partner, alice, bob] = await viem.getWalletClients();
    c = await viem.deployContract("AfriKES", [
      admin.account.address, operator.account.address, partner.account.address,
    ]);
  });
  const deposit = (amount: bigint, ref: string, to = partner.account.address) =>
    c.write.confirmDeposit([to, amount, ref], as(operator));

  it("mints 1:1 against a confirmed deposit", async () => {
    await deposit(kes(5000), "R1");
    await c.write.mint([kes(5000)], as(partner));
    assert.equal(await c.read.balanceOf([partner.account.address]), kes(5000));
    assert.equal(await c.read.totalSupply(), await c.read.reserve());
  });

  it("refuses to mint without, or beyond, a deposit", async () => {
    await fails(c.write.mint([1n], as(partner)), "NotEnoughDeposited");
    await deposit(kes(100), "R1");
    await fails(c.write.mint([kes(100) + 1n], as(partner)), "NotEnoughDeposited");
    await c.write.mint([kes(100)], as(partner));
    await fails(c.write.mint([1n], as(partner)), "NotEnoughDeposited");
    await capHolds();
  });

  it("lets only approved partners mint and only the operator confirm deposits", async () => {
    await fails(c.write.mint([1n], as(alice)), "NotPartner");
    await fails(deposit(1n, "R1", alice.account.address), "NotPartner");
    await fails(
      c.write.confirmDeposit([partner.account.address, 1n, "R1"], as(admin)),
      "AccessControlUnauthorizedAccount",
    );
  });

  it("counts each payment reference once", async () => {
    await deposit(kes(10), "SAME");
    await fails(deposit(kes(10), "SAME"), "PaymentAlreadyUsed");
    assert.equal(await c.read.reserve(), kes(10));
  });

  it("redeems 1:1: burns tokens and lowers the reserve", async () => {
    await deposit(kes(1000), "R1");
    await c.write.mint([kes(1000)], as(partner));
    await c.write.transfer([alice.account.address, kes(400)], as(partner));
    await c.write.redeem([kes(150.5), "OUT1"], as(alice));
    assert.equal(await c.read.balanceOf([alice.account.address]), kes(249.5));
    assert.equal(await c.read.totalSupply(), kes(849.5));
    assert.equal(await c.read.reserve(), kes(849.5));
    await fails(c.write.redeem([kes(250), "OUT2"], as(alice)), "ERC20InsufficientBalance");
    await fails(c.write.redeem([0n, "OUT3"], as(alice)), "ZeroAmount");
  });

  it("faucet pays a set, backed amount once per cooldown", async () => {
    const to = alice.account.address;
    await fails(c.write.claimFaucet([to], as(bob)), "FaucetEmpty");
    await deposit(kes(2000), "POOL", c.address);
    await c.write.claimFaucet([to], as(bob));
    assert.equal(await c.read.balanceOf([to]), kes(1000));
    await fails(c.write.claimFaucet([to], as(bob)), "FaucetCooldown");
    await networkHelpers.time.increase(3601);
    await c.write.claimFaucet([to], as(bob));
    await fails(c.write.claimFaucet([bob.account.address], as(bob)), "FaucetEmpty");
    await capHolds();
  });

  it("pauses everything and freezes single wallets", async () => {
    await deposit(kes(100), "R1");
    await c.write.mint([kes(50)], as(partner));
    await c.write.setFrozen([alice.account.address, true], as(admin));
    await fails(c.write.transfer([alice.account.address, 1n], as(partner)), "WalletIsFrozen");
    await c.write.pause(as(admin));
    await fails(c.write.mint([1n], as(partner)), "EnforcedPause");
    await fails(c.write.redeem([1n, "X"], as(partner)), "EnforcedPause");
    await fails(deposit(1n, "R2"), "EnforcedPause");
    await c.write.unpause(as(admin));
    await c.write.redeem([1n, "X"], as(partner));
    await fails(c.write.pause(as(alice)), "AccessControlUnauthorizedAccount");
  });

  it("keeps the partner list in step with approvals", async () => {
    await c.write.setPartner([alice.account.address, true], as(admin));
    await c.write.setPartner([alice.account.address, true], as(admin));
    assert.equal((await c.read.partners()).length, 2);
    await deposit(kes(5), "R1");
    await c.write.setPartner([partner.account.address, false], as(admin));
    assert.deepEqual((await c.read.partners()).map((a: string) => a.toLowerCase()), [alice.account.address.toLowerCase()]);
    await fails(c.write.mint([1n], as(partner)), "NotPartner");
    await fails(c.write.setPartner([zeroAddress, true], as(admin)), "ZeroAddress");
  });
});
