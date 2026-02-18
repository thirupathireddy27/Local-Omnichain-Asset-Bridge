const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Chain B Contracts", function () {
    let WrappedVaultToken, BridgeMint, GovernanceVoting;
    let wrappedVaultToken, bridgeMint, governanceVoting;
    let owner, relayer, user, voter1, voter2;

    beforeEach(async function () {
        [owner, relayer, user, voter1, voter2] = await ethers.getSigners();

        // Deploy WrappedVaultToken
        WrappedVaultToken = await ethers.getContractFactory("WrappedVaultToken");
        wrappedVaultToken = await WrappedVaultToken.deploy();

        // Deploy BridgeMint
        BridgeMint = await ethers.getContractFactory("BridgeMint");
        bridgeMint = await BridgeMint.deploy(await wrappedVaultToken.getAddress());

        // Deploy GovernanceVoting
        GovernanceVoting = await ethers.getContractFactory("GovernanceVoting");
        governanceVoting = await GovernanceVoting.deploy(await wrappedVaultToken.getAddress());

        // Setup Roles
        const MINTER_ROLE = await wrappedVaultToken.MINTER_ROLE();
        await wrappedVaultToken.grantRole(MINTER_ROLE, await bridgeMint.getAddress());

        const RELAYER_ROLE = await bridgeMint.RELAYER_ROLE();
        await bridgeMint.grantRole(RELAYER_ROLE, relayer.address);
    });

    describe("BridgeMint", function () {
        it("Should mint wrapped tokens only by relayer", async function () {
            const amount = ethers.parseEther("100");
            await bridgeMint.connect(relayer).mintWrapped(user.address, amount, 0);

            expect(await wrappedVaultToken.balanceOf(user.address)).to.equal(amount);
        });

        it("Should fail mint if called by non-relayer", async function () {
            const amount = ethers.parseEther("100");
            await expect(bridgeMint.connect(user).mintWrapped(user.address, amount, 0))
                .to.be.reverted;
        });

        it("Should prevent replay attack on mint", async function () {
            const amount = ethers.parseEther("100");
            await bridgeMint.connect(relayer).mintWrapped(user.address, amount, 0);

            await expect(bridgeMint.connect(relayer).mintWrapped(user.address, amount, 0))
                .to.be.revertedWith("Nonce already processed");
        });

        it("Should burn tokens and emit Burned event", async function () {
            const amount = ethers.parseEther("50");
            // Mint first
            await bridgeMint.connect(relayer).mintWrapped(user.address, amount, 0);

            await expect(bridgeMint.connect(user).burn(amount))
                .to.emit(bridgeMint, "Burned")
                .withArgs(user.address, amount, 0);

            expect(await wrappedVaultToken.balanceOf(user.address)).to.equal(0);
        });
    });

    describe("GovernanceVoting", function () {
        it("Should allow voting and pass proposal", async function () {
            // Mint tokens to voters
            await bridgeMint.connect(relayer).mintWrapped(voter1.address, ethers.parseEther("60"), 1);
            await bridgeMint.connect(relayer).mintWrapped(voter2.address, ethers.parseEther("60"), 2);

            // Create proposal
            await governanceVoting.createProposal("Pause Bridge");
            const proposalId = 1;

            // Vote
            await governanceVoting.connect(voter1).vote(proposalId);
            await expect(governanceVoting.connect(voter2).vote(proposalId))
                .to.emit(governanceVoting, "ProposalPassed");

            const proposal = await governanceVoting.proposals(proposalId);
            expect(proposal.executed).to.be.true;
        });
    });
});
