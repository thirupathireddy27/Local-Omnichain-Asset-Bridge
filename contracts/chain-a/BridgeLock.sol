// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract BridgeLock is Pausable, AccessControl, ReentrancyGuard {
    bytes32 public constant RELAYER_ROLE = keccak256("RELAYER_ROLE");
    bytes32 public constant GOVERNANCE_ROLE = keccak256("GOVERNANCE_ROLE");

    IERC20 public vaultToken;
    mapping(uint256 => bool) public processedNonces;
    uint256 public currentNonce;

    event Locked(address indexed user, uint256 amount, uint256 nonce);
    event Unlocked(address indexed user, uint256 amount, uint256 nonce);

    constructor(address _vaultToken) {
        vaultToken = IERC20(_vaultToken);
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(RELAYER_ROLE, msg.sender); // Initially deployer is relayer for testing
    }

    function lock(uint256 amount) external whenNotPaused nonReentrant {
        require(amount > 0, "Amount must be greater than 0");
        require(vaultToken.transferFrom(msg.sender, address(this), amount), "Transfer failed");
        
        uint256 nonce = currentNonce++;
        emit Locked(msg.sender, amount, nonce);
    }

    function unlock(address user, uint256 amount, uint256 nonce) external onlyRole(RELAYER_ROLE) whenNotPaused nonReentrant {
        require(!processedNonces[nonce], "Nonce already processed");
        processedNonces[nonce] = true;
        
        require(vaultToken.transfer(user, amount), "Transfer failed");
        emit Unlocked(user, amount, nonce);
    }

    function pause() external onlyRole(GOVERNANCE_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(GOVERNANCE_ROLE) {
        _unpause();
    }
    
    // Allow admin to set governance address (e.g., GovernanceEmergency contract)
    function setGovernance(address _governance) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _grantRole(GOVERNANCE_ROLE, _governance);
    }
    
    // Allow admin to set relayer address
    function setRelayer(address _relayer) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _grantRole(RELAYER_ROLE, _relayer);
    }
}
