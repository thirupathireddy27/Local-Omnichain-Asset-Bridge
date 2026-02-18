// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "./WrappedVaultToken.sol";

contract GovernanceVoting is AccessControl {
    WrappedVaultToken public token;

    struct Proposal {
        uint256 id;
        string description;
        uint256 voteCount;
        bool executed;
        mapping(address => bool) hasVoted;
    }

    mapping(uint256 => Proposal) public proposals;
    uint256 public proposalCount;
    
    // Threshold for passing a proposal (in token units)
    // For simplicity in this demo, strict threshold of 100 tokens
    uint256 public constant VOTE_THRESHOLD = 100 * 10**18; 

    event ProposalCreated(uint256 id, string description);
    event Voted(uint256 id, address voter, uint256 weight);
    event ProposalPassed(uint256 proposalId, bytes data); // payload to relay

    constructor(address _token) {
        token = WrappedVaultToken(_token);
    }

    function createProposal(string memory description) external {
        proposalCount++;
        Proposal storage p = proposals[proposalCount];
        p.id = proposalCount;
        p.description = description;
        // In real governance, you'd store more data
        
        emit ProposalCreated(proposalCount, description);
    }

    function vote(uint256 proposalId) external {
        Proposal storage p = proposals[proposalId];
        require(!p.executed, "Proposal already executed");
        require(!p.hasVoted[msg.sender], "Already voted");

        uint256 weight = token.balanceOf(msg.sender);
        require(weight > 0, "No voting power");

        p.hasVoted[msg.sender] = true;
        p.voteCount += weight;

        emit Voted(proposalId, msg.sender, weight);

        if (p.voteCount >= VOTE_THRESHOLD) {
            _execute(proposalId);
        }
    }

    function _execute(uint256 proposalId) internal {
        Proposal storage p = proposals[proposalId];
        p.executed = true;

        // Hardcoded action: "EMERGENCY_PAUSE" encoded
        bytes memory data = abi.encode("EMERGENCY_PAUSE");
        
        emit ProposalPassed(proposalId, data);
    }
}
