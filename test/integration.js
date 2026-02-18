const { ethers } = require("ethers");
require("dotenv").config();

async function main() {
    console.log("Starting Integration Tests...");

    // Providers
    const providerA = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
    const providerB = new ethers.JsonRpcProvider("http://127.0.0.1:9545");

    // Signer (Use Deployer key)
    const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY);
    const signerA = wallet.connect(providerA);
    const signerB = wallet.connect(providerB);

    console.log(`Testing with account: ${wallet.address}`);

    // Configuration - Contracts (From Env or Hardcoded if needed)
    // NOTE: In a real run, these need to be updated with actual deployed addresses. 
    // For this script to work, the user must update .env with deployed addresses after docker-compose up
    const bridgeLockAddr = process.env.BRIDGE_LOCK_ADDRESS;
    const vaultTokenAddr = process.env.VAULT_TOKEN_ADDRESS; // We might need to export this
    const bridgeMintAddr = process.env.BRIDGE_MINT_ADDRESS;
    const wrappedTokenAddr = process.env.WRAPPED_TOKEN_ADDRESS; // We might need to export this
    const governanceVotingAddr = process.env.GOVERNANCE_VOTING_ADDRESS;

    if (!bridgeLockAddr || !bridgeMintAddr) {
        console.error("Please set contract addresses in .env for integration tests.");
        return;
    }

    // ABIs (Simplified)
    const ERC20_ABI = [
        "function approve(address spender, uint256 amount) external returns (bool)",
        "function balanceOf(address account) external view returns (uint256)",
        "function transfer(address to, uint256 amount) external returns (bool)"
    ];
    const LOCK_ABI = ["function lock(uint256 amount) external", "function paused() external view returns (bool)"];
    const MINT_ABI = ["function burn(uint256 amount) external"];
    const GOV_ABI = ["function createProposal(string) external", "function vote(uint256) external", "function proposals(uint256) external view returns (uint256, string, uint256, bool)"];

    // Contract Instances
    const vaultToken = new ethers.Contract(vaultTokenAddr, ERC20_ABI, signerA);
    const bridgeLock = new ethers.Contract(bridgeLockAddr, LOCK_ABI, signerA);
    const wrappedToken = new ethers.Contract(wrappedTokenAddr, ERC20_ABI, signerB);
    const bridgeMint = new ethers.Contract(bridgeMintAddr, MINT_ABI, signerB);
    const governanceVoting = new ethers.Contract(governanceVotingAddr, GOV_ABI, signerB);

    // --- TEST 1: Lock (A) -> Mint (B) ---
    console.log("\n--- TEST 1: Lock -> Mint ---");
    const amount = ethers.parseEther("50");

    // Check initial balance
    const initBalA = await vaultToken.balanceOf(wallet.address);
    const initBalB = await wrappedToken.balanceOf(wallet.address);
    console.log(`Initial Balance A: ${ethers.formatEther(initBalA)}`);
    console.log(`Initial Balance B: ${ethers.formatEther(initBalB)}`);

    // Approve & Lock
    console.log("Approving and Locking...");
    await (await vaultToken.approve(bridgeLockAddr, amount)).wait();
    await (await bridgeLock.lock(amount)).wait();
    console.log("Locked on Chain A. Waiting for Relayer...");

    // Wait for Relayer (e.g., 10 seconds)
    await new Promise(r => setTimeout(r, 10000));

    // Check Final Balance
    const finalBalB = await wrappedToken.balanceOf(wallet.address);
    console.log(`Final Balance B: ${ethers.formatEther(finalBalB)}`);

    if (finalBalB > initBalB) {
        console.log("SUCCESS: Tokens minted on Chain B.");
    } else {
        console.error("FAILURE: Tokens NOT minted on Chain B.");
    }

    // --- TEST 2: Burn (B) -> Unlock (A) ---
    console.log("\n--- TEST 2: Burn -> Unlock ---");

    // Burn
    console.log("Burning on Chain B...");
    // BridgeMint needs invalidating? No, we call burn on BridgeMint.
    // Wait, specifically BridgeMint.burn(amount) which calls wrappedToken.burn(msg.sender, amount)
    // Is allowance needed? WrappedVaultToken doesn't implement burnFrom logic in burn std, but BridgeMint calls wrappedToken.burn(msg.sender, ...).
    // Actually, BridgeMint calls wrappedToken.burn(msg.sender, amount). 
    // Standard ERC20Burnable `burn` burns from msg.sender. `burnFrom` burns from other.
    // Our WrappedVaultToken has `burn(from, amount)` onlyRole(MINTER).
    // BridgeMint calls `wrappedToken.burn(msg.sender, amount)`.
    // So it burns from the USER (msg.sender of BridgeMint.burn).
    // This is correct.

    await (await bridgeMint.burn(amount)).wait();
    console.log("Burned on Chain B. Waiting for Relayer...");

    // Wait for Relayer
    await new Promise(r => setTimeout(r, 10000));

    // Check Final Balance A
    const finalBalA = await vaultToken.balanceOf(wallet.address);
    console.log(`Final Balance A: ${ethers.formatEther(finalBalA)}`);

    // Roughly equal (minus gas)
    // Actually we just check if it increased back
    if (finalBalA > (initBalA - amount)) { // It should be back to initBalA roughly
        console.log("SUCCESS: Tokens unlocked on Chain A.");
    } else {
        console.error("FAILURE: Tokens NOT unlocked on Chain A.");
    }

    // --- TEST 3: Governance Vote (B) -> Pause (A) ---
    console.log("\n--- TEST 3: Governance -> Pause ---");

    console.log("Creating Proposal...");
    await (await governanceVoting.createProposal("Pause Bridge")).wait();

    console.log("Voting...");
    // Note: We need enough wrapped tokens to pass threshold (100).
    // If we burned them all, we might fail.
    // Let's ensure we have enough.
    // If we don't, we might need to lock more or use another account.
    // For now, assume we have enough (deployer minted 1M on A, so likely has enough if we bridged enough).
    // Wait, we only bridged 50. We need 100.
    // Let's bridge more first.

    console.log("Bridging more tokens for voting power...");
    await (await vaultToken.approve(bridgeLockAddr, ethers.parseEther("100"))).wait();
    await (await bridgeLock.lock(ethers.parseEther("100"))).wait();
    await new Promise(r => setTimeout(r, 10000));

    // Vote (Proposal ID likely 1 if first run)
    // We need to fetch ID or guess. Assuming 1.
    await (await governanceVoting.vote(1)).wait();
    console.log("Voted. Proposal Passed event should emit. Waiting for Relayer...");

    // Wait for Relayer
    await new Promise(r => setTimeout(r, 10000));

    // Check Pause Status
    const isPaused = await bridgeLock.paused();
    console.log(`Bridge Paused Status: ${isPaused}`);

    if (isPaused) {
        console.log("SUCCESS: Bridge Paused on Chain A.");
    } else {
        console.error("FAILURE: Bridge NOT Paused on Chain A.");
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
