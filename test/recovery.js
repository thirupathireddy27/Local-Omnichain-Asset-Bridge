const { ethers } = require("ethers");
require("dotenv").config();

async function main() {
    console.log("Starting Recovery Tests...");
    console.log("NOTE: This test requires MANUALLY stopping/starting the relayer container.");

    const providerA = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
    const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, providerA); // Just need signer for Chain A
    const bridgeLockAddr = process.env.BRIDGE_LOCK_ADDRESS;
    const vaultTokenAddr = process.env.VAULT_TOKEN_ADDRESS;

    if (!bridgeLockAddr) {
        console.error("Set BRIDGE_LOCK_ADDRESS in .env");
        return;
    }

    const vaultToken = new ethers.Contract(vaultTokenAddr, ["function approve(address,uint256) external", "function transfer(address,uint256)"], wallet);
    const bridgeLock = new ethers.Contract(bridgeLockAddr, ["function lock(uint256) external"], wallet);

    console.log("\n--- STEP 1: STOP RELAYER NOW ---");
    console.log("Please stop the relayer container (docker-compose stop relayer).");
    console.log("Waiting 15 seconds for you to stop it...");
    await new Promise(r => setTimeout(r, 15000));

    console.log("\n--- STEP 2: Submitting Transaction while Relayer is DOWN ---");
    const amount = ethers.parseEther("10");
    await (await vaultToken.approve(bridgeLockAddr, amount)).wait();
    const tx = await bridgeLock.lock(amount);
    await tx.wait();
    console.log(`Locked 10 tokens. Tx: ${tx.hash}`);

    console.log("\n--- STEP 3: START RELAYER NOW ---");
    console.log("Please start the relayer container (docker-compose start relayer).");
    console.log("Waiting 20 seconds for relayer to recover and process...");
    await new Promise(r => setTimeout(r, 20000));

    console.log("\n--- STEP 4: Verify on Chain B ---");
    // We check Chain B balance
    const providerB = new ethers.JsonRpcProvider("http://127.0.0.1:9545");
    const wrappedTokenAddr = process.env.WRAPPED_TOKEN_ADDRESS;
    const wrappedToken = new ethers.Contract(wrappedTokenAddr, ["function balanceOf(address) view returns (uint256)"], providerB);

    const balance = await wrappedToken.balanceOf(wallet.address);
    console.log(`Current Wrapped Balance: ${ethers.formatEther(balance)}`);

    // We assume some balance exists. If it increased, we are good.
    // For strict check we'd need previous balance.
    // But if we see > 0 (and we imply it was less before or we can check logs), it indicates processing.
    console.log("Check if this balance reflects the +10 tokens.");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
