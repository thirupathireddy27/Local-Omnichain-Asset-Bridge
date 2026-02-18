# System Architecture

The Local Omnichain Asset Bridge connects two independent blockchains (Settlement and Execution) via an off-chain Relayer service.

## Architecture Diagram

```mermaid
graph TD
    subgraph "Chain A (Settlement)"
        VT[VaultToken]
        BL[BridgeLock]
        GE[GovernanceEmergency]
        
        VT -->|approve/transfer| BL
        BL -->|emit Locked| A_Event[Events]
        BL -->|emit Unlocked| A_Event
        GE -->|pause| BL
    end

    subgraph "Chain B (Execution)"
        WVT[WrappedVaultToken]
        BM[BridgeMint]
        GV[GovernanceVoting]
        
        BM -->|mint| WVT
        BM -->|burn| WVT
        GV -->|emit ProposalPassed| B_Event[Events]
        WVT -->|voting power| GV
    end

    subgraph "Relayer Service (Node.js)"
        L_A[Listener Chain A]
        L_B[Listener Chain B]
        DB[(SQLite DB)]
        Tx_A[Submitter Chain A]
        Tx_B[Submitter Chain B]
        
        A_Event -->|Locked| L_A
        B_Event -->|Burned/ProposalPassed| L_B
        
        L_A -->|check nonce| DB
        L_B -->|check nonce| DB
        
        L_A -->|if valid| Tx_B
        L_B -->|if valid| Tx_A
        
        Tx_B -->|mintWrapped| BM
        Tx_A -->|unlock/pauseBridge| BL
        Tx_A -->|pauseBridge| GE
        
        Tx_A -->|save nonce| DB
        Tx_B -->|save nonce| DB
    end
```

## Component Roles

### 1. Chain A (Settlement)
- **VaultToken**: The canonical asset.
- **BridgeLock**: Custody contract. Locks assets. Only the Relayer can unlock.
- **GovernanceEmergency**: Allows emergency actions (pausing) triggered by cross-chain governance.

### 2. Chain B (Execution)
- **WrappedVaultToken**: Representation of the asset on Chain B.
- **BridgeMint**: Mints/Burns wrapped tokens. Only Relayer can mint.
- **GovernanceVoting**: Token holders vote on proposals. Passing triggers events for Relayer.

### 3. Relayer Service
- **Event Listening**: Monitors both chains for valid events.
- **Persistence**: Uses SQLite to store processed nonces, preventing replay attacks and handling restarts.
- **Confirmation Depth**: Waits for blocks to confirm finality before processing.
- **Reliability**: Auto-restarts via Docker and resumes from database state.
