const { ethers } = require("ethers");
require("dotenv").config();

async function main() {
    console.log("Debugging Balance B...");
    const providerB = new ethers.JsonRpcProvider("http://127.0.0.1:9545");
    const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, providerB);
    const wrappedTokenAddr = process.env.WRAPPED_TOKEN_ADDRESS;
    console.log("WrappedToken Address:", wrappedTokenAddr);

    if (!wrappedTokenAddr) {
        console.error("No WRAPPED_TOKEN_ADDRESS in .env");
        return;
    }

    try {
        const wrappedToken = new ethers.Contract(wrappedTokenAddr, ["function balanceOf(address) view returns (uint256)"], wallet);
        const balance = await wrappedToken.balanceOf(wallet.address);
        console.log("Balance B:", ethers.formatEther(balance));
    } catch (error) {
        console.error("Error fetching balance B:", error);
    }
}

main();
