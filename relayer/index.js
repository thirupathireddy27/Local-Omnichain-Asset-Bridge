import dotenv from 'dotenv';
import { ethers } from 'ethers';
import Database from './db.js';

dotenv.config();

// ABI definitions (simplified for relayer needs)
const BRIDGE_LOCK_ABI = [
    "event Locked(address indexed user, uint256 amount, uint256 nonce)",
    "function unlock(address user, uint256 amount, uint256 nonce) external",
    "function pause() external"
];

const BRIDGE_MINT_ABI = [
    "event Burned(address indexed user, uint256 amount, uint256 nonce)",
    "function mintWrapped(address user, uint256 amount, uint256 nonce) external"
];

const GOVERNANCE_EMERGENCY_ABI = [
    "function pauseBridge() external"
];

const GOVERNANCE_VOTING_ABI = [
    "event ProposalPassed(uint256 proposalId, bytes data)"
];

// Use 1 confirmation for local fast testing
const CONFIRMATION_DEPTH = parseInt(process.env.CONFIRMATION_DEPTH || "1");

class Relayer {
    constructor() {
        this.db = new Database(process.env.DB_PATH);

        // Providers
        this.providerA = new ethers.JsonRpcProvider(process.env.CHAIN_A_RPC_URL);
        this.providerB = new ethers.JsonRpcProvider(process.env.CHAIN_B_RPC_URL);

        // Signers (Relayer Wallet)
        this.signerA = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, this.providerA);
        this.signerB = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, this.providerB);

        this.bridgeLockAddress = process.env.BRIDGE_LOCK_ADDRESS;
        this.governanceEmergencyAddress = process.env.GOVERNANCE_EMERGENCY_ADDRESS;
        this.bridgeMintAddress = process.env.BRIDGE_MINT_ADDRESS;
        this.governanceVotingAddress = process.env.GOVERNANCE_VOTING_ADDRESS;
    }

    async start() {
        console.log("Starting Relayer Service...");

        if (!this.bridgeLockAddress || !this.bridgeMintAddress) {
            console.error("Error: Contract addresses not set in environment variables.");
        }

        // Initialize Contracts
        this.bridgeLock = new ethers.Contract(this.bridgeLockAddress, BRIDGE_LOCK_ABI, this.signerA);
        this.governanceEmergency = new ethers.Contract(this.governanceEmergencyAddress, GOVERNANCE_EMERGENCY_ABI, this.signerA);

        this.bridgeMint = new ethers.Contract(this.bridgeMintAddress, BRIDGE_MINT_ABI, this.signerB);
        this.governanceVoting = new ethers.Contract(this.governanceVotingAddress, GOVERNANCE_VOTING_ABI, this.signerB);

        console.log(`Listening on Chain A (Settlement): ${this.bridgeLockAddress}`);
        console.log(`Listening on Chain B (Execution): ${this.bridgeMintAddress}, ${this.governanceVotingAddress}`);

        // Listen for Locked events on Chain A
        this.bridgeLock.on("Locked", async (user, amount, nonce, event) => {
            console.log(`[Chain A] Locked event detected: Nonce ${nonce}, Amount ${amount}`);
            await this.handleLocked(user, amount, nonce, event);
        });

        // Listen for Burned events on Chain B
        this.bridgeMint.on("Burned", async (user, amount, nonce, event) => {
            console.log(`[Chain B] Burned event detected: Nonce ${nonce}, Amount ${amount}`);
            await this.handleBurned(user, amount, nonce, event);
        });

        // Listen for ProposalPassed events on Chain B
        this.governanceVoting.on("ProposalPassed", async (proposalId, data, event) => {
            console.log(`[Chain B] ProposalPassed detected: ID ${proposalId}`);
            await this.handleProposalPassed(proposalId, data, event);
        });
    }

    async handleLocked(user, amount, nonce, event) {
        try {
            if (await this.db.isProcessed(1111, nonce.toString())) {
                console.log(`[Relayer] Nonce ${nonce} from Chain A already processed. Skipping.`);
                return;
            }

            // Fix for ethers v6: getTransaction + wait
            const txObj = await this.providerA.getTransaction(event.log.transactionHash);
            if (txObj) await txObj.wait(CONFIRMATION_DEPTH);

            console.log(`[Relayer] Processing Lock: Minting ${amount} to ${user} on Chain B...`);

            const tx = await this.bridgeMint.mintWrapped(user, amount, nonce);
            console.log(`[Chain B] Mint tx sent: ${tx.hash}`);
            await tx.wait();

            await this.db.markProcessed(1111, nonce.toString());
            console.log(`[Relayer] Processed Lock Nonce ${nonce} successfully.`);

        } catch (error) {
            console.error(`[Relayer] Error processing Lock: ${error.message}`);
        }
    }

    async handleBurned(user, amount, nonce, event) {
        try {
            if (await this.db.isProcessed(2222, nonce.toString())) {
                console.log(`[Relayer] Nonce ${nonce} from Chain B already processed. Skipping.`);
                return;
            }

            const txObj = await this.providerB.getTransaction(event.log.transactionHash);
            if (txObj) await txObj.wait(CONFIRMATION_DEPTH);

            console.log(`[Relayer] Processing Burn: Unlocking ${amount} to ${user} on Chain A...`);

            const tx = await this.bridgeLock.unlock(user, amount, nonce);
            console.log(`[Chain A] Unlock tx sent: ${tx.hash}`);
            await tx.wait();

            await this.db.markProcessed(2222, nonce.toString());
            console.log(`[Relayer] Processed Burn Nonce ${nonce} successfully.`);

        } catch (error) {
            console.error(`[Relayer] Error processing Burn: ${error.message}`);
        }
    }

    async handleProposalPassed(proposalId, data, event) {
        try {
            if (await this.db.isProcessed(9999, proposalId.toString())) {
                console.log(`[Relayer] Proposal ${proposalId} already processed. Skipping.`);
                return;
            }

            const txObj = await this.providerB.getTransaction(event.log.transactionHash);
            if (txObj) await txObj.wait(CONFIRMATION_DEPTH);

            console.log(`[Relayer] Processing Governance: Pausing Chain A...`);

            const tx = await this.governanceEmergency.pauseBridge();
            console.log(`[Chain A] Pause tx sent: ${tx.hash}`);
            await tx.wait();

            await this.db.markProcessed(9999, proposalId.toString());
            console.log(`[Relayer] Processed Proposal ${proposalId} successfully.`);

        } catch (error) {
            console.error(`[Relayer] Error processing Governance: ${error.message}`);
        }
    }
}

const relayer = new Relayer();
relayer.start().catch(err => console.error(err));
