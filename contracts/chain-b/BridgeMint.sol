// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./WrappedVaultToken.sol";

contract BridgeMint is AccessControl, ReentrancyGuard {
    bytes32 public constant RELAYER_ROLE = keccak256("RELAYER_ROLE");

    WrappedVaultToken public wrappedToken;
    mapping(uint256 => bool) public processedNonces;
    uint256 public currentNonce;

    event Burned(address indexed user, uint256 amount, uint256 nonce);

    constructor(address _wrappedToken) {
        wrappedToken = WrappedVaultToken(_wrappedToken);
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(RELAYER_ROLE, msg.sender);
    }

    function mintWrapped(address user, uint256 amount, uint256 nonce) external onlyRole(RELAYER_ROLE) nonReentrant {
        require(!processedNonces[nonce], "Nonce already processed");
        processedNonces[nonce] = true;
        
        wrappedToken.mint(user, amount);
    }

    function burn(uint256 amount) external nonReentrant {
        require(amount > 0, "Amount must be greater than 0");
        
        // Burn tokens from the user
        // The BridgeMint contract needs MINTER_ROLE on WrappedVaultToken
        // It burns from the user's address. Note: The user might need to approve this contract first depending on implementation,
        // but since we are using AccessControl based burn on the token, we can just call burn(from, amount)
        // However, standard ERC20 burn usually burns from msg.sender.
        // Our WrappedVaultToken.burn takes a 'from' address and is restricted to MINTER_ROLE.
        // So this contract (BridgeMint) calls wrappedToken.burn(msg.sender, amount)
        
        wrappedToken.burn(msg.sender, amount);
        
        uint256 nonce = currentNonce++;
        emit Burned(msg.sender, amount, nonce);
    }

    function setRelayer(address _relayer) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _grantRole(RELAYER_ROLE, _relayer);
    }
}
