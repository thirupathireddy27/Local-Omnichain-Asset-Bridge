const hre = require("hardhat");

async function main() {
    console.log("Deploying contracts to Chain A (Settlement)...");

    // 1. Deploy VaultToken
    const VaultToken = await hre.ethers.getContractFactory("VaultToken");
    const vaultToken = await VaultToken.deploy();
    await vaultToken.waitForDeployment();
    const vaultTokenAddress = await vaultToken.getAddress();
    console.log(`VaultToken deployed to: ${vaultTokenAddress}`);

    // 2. Deploy BridgeLock
    const BridgeLock = await hre.ethers.getContractFactory("BridgeLock");
    const bridgeLock = await BridgeLock.deploy(vaultTokenAddress);
    await bridgeLock.waitForDeployment();
    const bridgeLockAddress = await bridgeLock.getAddress();
    console.log(`BridgeLock deployed to: ${bridgeLockAddress}`);

    // 3. Deploy GovernanceEmergency
    const GovernanceEmergency = await hre.ethers.getContractFactory("GovernanceEmergency");
    const governanceEmergency = await GovernanceEmergency.deploy(bridgeLockAddress);
    await governanceEmergency.waitForDeployment();
    const governanceEmergencyAddress = await governanceEmergency.getAddress();
    console.log(`GovernanceEmergency deployed to: ${governanceEmergencyAddress}`);

    // 4. Setup Permissions
    const [deployer] = await hre.ethers.getSigners();
    const BRIDGE_LOCK_GOVERNANCE_ROLE = await bridgeLock.GOVERNANCE_ROLE();

    console.log("Setting up permissions...");
    const tx = await bridgeLock.connect(deployer).grantRole(BRIDGE_LOCK_GOVERNANCE_ROLE, governanceEmergencyAddress);
    await tx.wait();
    console.log("Granted GOVERNANCE_ROLE to GovernanceEmergency contract");

    console.log("Chain A Deployment Complete!");
    console.log(`VaultToken=${vaultTokenAddress}`);
    console.log(`BridgeLock=${bridgeLockAddress}`);
    console.log(`GovernanceEmergency=${governanceEmergencyAddress}`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
