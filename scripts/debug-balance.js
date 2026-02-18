const { ethers } = require("ethers");
require("dotenv").config();

async function main() {
    console.log("Debugging Balance...");
    const providerA = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
    const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, providerA);
    const vaultTokenAddr = process.env.VAULT_TOKEN_ADDRESS;
    console.log("VaultToken Address:", vaultTokenAddr);

    if (!vaultTokenAddr) {
        console.error("No VAULT_TOKEN_ADDRESS in .env");
        return;
    }

    try {
        const vaultToken = new ethers.Contract(vaultTokenAddr, ["function balanceOf(address) view returns (uint256)"], wallet);
        const balance = await vaultToken.balanceOf(wallet.address);
        console.log("Balance:", ethers.formatEther(balance));
    } catch (error) {
        console.error("Error fetching balance:", error);
    }
}

main();
