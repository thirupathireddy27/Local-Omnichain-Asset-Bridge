const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Chain A Contracts", function () {
    let VaultToken, BridgeLock, GovernanceEmergency;
    let vaultToken, bridgeLock, governanceEmergency;
    let owner, relayer, user, otherAccount;

    beforeEach(async function () {
        [owner, relayer, user, otherAccount] = await ethers.getSigners();

        // Deploy VaultToken
        VaultToken = await ethers.getContractFactory("VaultToken");
        vaultToken = await VaultToken.deploy();

        // Deploy BridgeLock
        BridgeLock = await ethers.getContractFactory("BridgeLock");
        bridgeLock = await BridgeLock.deploy(await vaultToken.getAddress());

        // Deploy GovernanceEmergency
        GovernanceEmergency = await ethers.getContractFactory("GovernanceEmergency");
        governanceEmergency = await GovernanceEmergency.deploy(await bridgeLock.getAddress());

        // Setup Roles
        const RELAYER_ROLE = await bridgeLock.RELAYER_ROLE();
        await bridgeLock.grantRole(RELAYER_ROLE, relayer.address);

        const GOVERNANCE_ROLE = await bridgeLock.GOVERNANCE_ROLE();
        await bridgeLock.grantRole(GOVERNANCE_ROLE, await governanceEmergency.getAddress());

        const GE_RELAYER_ROLE = await governanceEmergency.RELAYER_ROLE();
        await governanceEmergency.grantRole(GE_RELAYER_ROLE, relayer.address);

        // Mint tokens to user for testing
        await vaultToken.transfer(user.address, ethers.parseEther("1000"));
        await vaultToken.connect(user).approve(await bridgeLock.getAddress(), ethers.parseEther("1000"));
    });

    describe("BridgeLock", function () {
        it("Should lock tokens and emit Locked event", async function () {
            const amount = ethers.parseEther("100");
            await expect(bridgeLock.connect(user).lock(amount))
                .to.emit(bridgeLock, "Locked")
                .withArgs(user.address, amount, 0);

            expect(await vaultToken.balanceOf(await bridgeLock.getAddress())).to.equal(amount);
        });

        it("Should unlock tokens only by relayer", async function () {
            const amount = ethers.parseEther("100");
            // First lock to have balance in contract
            await bridgeLock.connect(user).lock(amount);

            // Unlock
            await expect(bridgeLock.connect(relayer).unlock(user.address, amount, 0))
                .to.emit(bridgeLock, "Unlocked")
                .withArgs(user.address, amount, 0);

            expect(await vaultToken.balanceOf(user.address)).to.equal(ethers.parseEther("1000"));
        });

        it("Should fail to unlock if called by non-relayer", async function () {
            const amount = ethers.parseEther("100");
            await expect(bridgeLock.connect(user).unlock(user.address, amount, 0))
                .to.be.reverted; // AccessControl revert
        });

        it("Should prevent replay attack on unlock", async function () {
            const amount = ethers.parseEther("100");
            await bridgeLock.connect(user).lock(amount);

            await bridgeLock.connect(relayer).unlock(user.address, amount, 0);

            await expect(bridgeLock.connect(relayer).unlock(user.address, amount, 0))
                .to.be.revertedWith("Nonce already processed");
        });
    });

    describe("GovernanceEmergency", function () {
        it("Should pause bridge when called by relayer", async function () {
            await governanceEmergency.connect(relayer).pauseBridge();
            expect(await bridgeLock.paused()).to.be.true;
        });

        it("Should prevent locking when paused", async function () {
            await governanceEmergency.connect(relayer).pauseBridge();
            const amount = ethers.parseEther("100");
            await expect(bridgeLock.connect(user).lock(amount))
                .to.be.revertedWithCustomError(bridgeLock, "EnforcedPause");
        });
    });
});
