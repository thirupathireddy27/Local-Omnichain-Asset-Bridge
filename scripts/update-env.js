const fs = require('fs');
const path = require('path');

const deployA = fs.readFileSync('deploy-a.txt', 'ucs2');
const deployB = fs.readFileSync('deploy-b.txt', 'ucs2');

// Regex to find addresses
const vaultTokenMatch = deployA.match(/VaultToken=(0x[a-fA-F0-9]{40})/);
const bridgeLockMatch = deployA.match(/BridgeLock=(0x[a-fA-F0-9]{40})/);
const governanceEmergencyMatch = deployA.match(/GovernanceEmergency=(0x[a-fA-F0-9]{40})/);

const wrappedTokenMatch = deployB.match(/WrappedVaultToken=(0x[a-fA-F0-9]{40})/);
const bridgeMintMatch = deployB.match(/BridgeMint=(0x[a-fA-F0-9]{40})/);
const governanceVotingMatch = deployB.match(/GovernanceVoting=(0x[a-fA-F0-9]{40})/);

if (!vaultTokenMatch || !bridgeLockMatch || !governanceEmergencyMatch) {
    console.error("Failed to parse Chain A addresses");
    process.exit(1);
}

const envContent = `CHAIN_A_RPC_URL=http://127.0.0.1:8545
CHAIN_B_RPC_URL=http://127.0.0.1:9545
DEPLOYER_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
BRIDGE_LOCK_ADDRESS=${bridgeLockMatch[1]}
GOVERNANCE_EMERGENCY_ADDRESS=${governanceEmergencyMatch[1]}
BRIDGE_MINT_ADDRESS=${bridgeMintMatch[1]}
GOVERNANCE_VOTING_ADDRESS=${governanceVotingMatch[1]}
VAULT_TOKEN_ADDRESS=${vaultTokenMatch[1]}
WRAPPED_TOKEN_ADDRESS=${wrappedTokenMatch[1]}
CONFIRMATION_DEPTH=1
DB_PATH=./relayer/data/processed_nonces.db
`;

fs.writeFileSync('.env', envContent);
console.log(".env updated successfully!");
