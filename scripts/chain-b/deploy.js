const hre = require("hardhat");

async function main() {
    console.log("Deploying contracts to Chain B (Execution)...");

    // 1. Deploy WrappedVaultToken
    const WrappedVaultToken = await hre.ethers.getContractFactory("WrappedVaultToken");
    const wrappedVaultToken = await WrappedVaultToken.deploy();
    await wrappedVaultToken.waitForDeployment();
    const wrappedVaultTokenAddress = await wrappedVaultToken.getAddress();
    console.log(`WrappedVaultToken deployed to: ${wrappedVaultTokenAddress}`);

    // 2. Deploy BridgeMint
    const BridgeMint = await hre.ethers.getContractFactory("BridgeMint");
    const bridgeMint = await BridgeMint.deploy(wrappedVaultTokenAddress);
    await bridgeMint.waitForDeployment();
    const bridgeMintAddress = await bridgeMint.getAddress();
    console.log(`BridgeMint deployed to: ${bridgeMintAddress}`);

    // 3. Deploy GovernanceVoting
    const GovernanceVoting = await hre.ethers.getContractFactory("GovernanceVoting");
    const governanceVoting = await GovernanceVoting.deploy(wrappedVaultTokenAddress);
    await governanceVoting.waitForDeployment();
    const governanceVotingAddress = await governanceVoting.getAddress();
    console.log(`GovernanceVoting deployed to: ${governanceVotingAddress}`);

    // 4. Setup Permissions
    const [deployer] = await hre.ethers.getSigners();
    const MINTER_ROLE = await wrappedVaultToken.MINTER_ROLE();

    console.log("Setting up permissions...");
    const tx = await wrappedVaultToken.connect(deployer).grantRole(MINTER_ROLE, bridgeMintAddress);
    await tx.wait();
    console.log("Granted MINTER_ROLE to BridgeMint contract");

    console.log("Chain B Deployment Complete!");
    console.log(`WrappedVaultToken=${wrappedVaultTokenAddress}`);
    console.log(`BridgeMint=${bridgeMintAddress}`);
    console.log(`GovernanceVoting=${governanceVotingAddress}`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
