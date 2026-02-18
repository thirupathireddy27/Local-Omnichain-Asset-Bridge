# Local Omnichain Asset Bridge

A robust two-chain asset bridge with a Node.js relayer and cross-chain governance, containerized with Docker.

## Project Overview

This system demonstrates a decentralized bridge architecture connecting a Settlement Chain (Chain A) and an Execution Chain (Chain B). Key features include:

- **Asset Bridging**: Lock tokens on Chain A to mint wrapped tokens on Chain B; Burn on Chain B to unlock on Chain A.
- **Relayer Service**: A fault-tolerant Node.js service that listens for events, waits for confirmations, and submits cross-chain transactions.
- **Replay Protection**: Nonce-based tracking with SQLite persistence to prevent double-spending and ensure recovery after crashes.
- **Cross-Chain Governance**: Governance votes on Chain B can trigger emergency pauses on Chain A.

## Prerequisites

- [Docker](https://www.docker.com/) & Docker Compose
- [Node.js](https://nodejs.org/) (v18+)

## Installation & Setup

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd "Local Omnichain Asset Bridge"
   ```

2. **Configure Environment**:
   Copy the example environment file:
   ```bash
   cp .env.example .env
   ```
   The defaults are set for the Docker environment.

3. **Start the System**:
   Run the entire stack (Chain A, Chain B, Relayer) with Docker Compose:
   ```bash
   docker-compose up --build
   ```
   Wait for the services to stabilize. You should see logs indicating the Relayer is listening on both chains.

## Testing

### Automated Tests (Unit)
Run unit tests for smart contracts locally (outside Docker for speed):
```bash
npm install
npx hardhat test
```

### Integration & End-to-End Tests
To verify the full flow with the running Docker environment:

1. **Ensure Docker is running** (`docker-compose up`).
2. **Update `.env`**: (Optional) If you deployed fresh contracts, ensure addresses match. *Note: For this submission, tests assume standard deployment or need manual address injection if dynamic.*
3. **Run Integration Script**:
   ```bash
   node tests/integration.js
   ```
   This script performs:
   - Lock (Chain A) -> Mint (Chain B)
   - Burn (Chain B) -> Unlock (Chain A)
   - Governance Vote (Chain B) -> Emergency Pause (Chain A)

### Failure Recovery Test
To test relayer resilience:
1. Start the system.
2. Run the recovery test instructions:
   ```bash
   node tests/recovery.js
   ```
   Follow the console prompts to manually stop and start the relayer using `docker-compose stop relayer` and `docker-compose start relayer`.

## Architecture

See [architecture.md](./architecture.md) for a detailed diagram and component breakdown.

## Implementation Details

- **Contracts**: Solidity 0.8.20 using OpenZeppelin for AccessControl and ERC20.
- **Relayer**: Node.js with `ethers.js` and `sqlite3`.
- **Infrastructure**: two `npx hardhat node` instances and one Node.js container, orchestrated via Docker Compose.

## License
MIT
