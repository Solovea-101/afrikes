// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/// @title AfriKES
/// @notice A testnet-only, reserve-accounted Kenyan shilling token.
/// @dev Amounts use two decimals: 1000 AfriKES is represented as 100000 units.
contract AfriKES is ERC20, Ownable, Pausable {
    error NotReserveOperator();
    error NotPartner();
    error InvalidAmount();
    error InvalidAddress();
    error ReferenceAlreadyUsed();
    error InsufficientMintCredit();
    error InsufficientReserve();
    error FrozenWallet();
    error FaucetCooldown();
    error FaucetEmpty();

    uint8 private constant TOKEN_DECIMALS = 2;

    uint256 public reserve;
    uint256 public faucetAmount;
    uint256 public faucetCooldown;

    mapping(address => bool) public reserveOperators;
    mapping(address => bool) public partners;
    mapping(address => uint256) public mintingCredit;
    mapping(address => bool) public frozen;
    mapping(bytes32 => bool) public usedDepositReferences;
    mapping(bytes32 => bool) public usedPayoutReferences;
    mapping(address => uint256) public lastFaucetClaim;

    event DepositConfirmed(address indexed partner, uint256 amount, bytes32 indexed depositReference);
    event AfriKESMinted(address indexed partner, address indexed recipient, uint256 amount);
    event AfriKESRedeemed(address indexed account, uint256 amount, bytes32 indexed payoutReference);
    event FaucetClaimed(address indexed recipient, uint256 amount);
    event PartnerUpdated(address indexed account, bool enabled);
    event ReserveOperatorUpdated(address indexed account, bool enabled);
    event WalletFrozen(address indexed account, bool frozen);

    constructor(uint256 faucetAmount_, uint256 faucetCooldown_)
        ERC20("AfriKES", "AFKES")
        Ownable(msg.sender)
    {
        faucetAmount = faucetAmount_;
        faucetCooldown = faucetCooldown_;
        reserveOperators[msg.sender] = true;
        partners[msg.sender] = true;
    }

    function decimals() public pure override returns (uint8) {
        return TOKEN_DECIMALS;
    }

    function confirmDeposit(address partner, uint256 amount, bytes32 depositReference)
        external
        onlyReserveOperator
    {
        if (!partners[partner] || amount == 0 || depositReference == bytes32(0)) revert InvalidAmount();
        if (usedDepositReferences[depositReference]) revert ReferenceAlreadyUsed();

        usedDepositReferences[depositReference] = true;
        reserve += amount;
        mintingCredit[partner] += amount;
        emit DepositConfirmed(partner, amount, depositReference);
    }

    function mint(uint256 amount) external onlyPartner {
        _mintFor(msg.sender, msg.sender, amount);
    }

    function mintTo(address recipient, uint256 amount) external onlyPartner {
        if (recipient == address(0)) revert InvalidAddress();
        _mintFor(msg.sender, recipient, amount);
    }

    function redeem(uint256 amount, bytes32 payoutReference) external {
        if (amount == 0 || payoutReference == bytes32(0)) revert InvalidAmount();
        if (amount > reserve) revert InsufficientReserve();
        if (usedPayoutReferences[payoutReference]) revert ReferenceAlreadyUsed();

        usedPayoutReferences[payoutReference] = true;
        _burn(msg.sender, amount);
        reserve -= amount;
        emit AfriKESRedeemed(msg.sender, amount, payoutReference);
    }

    /// @notice Transfers pre-backed faucet tokens held by this contract.
    /// @dev The backend calls this function to sponsor gas for a new judge wallet.
    function claimFaucet(address recipient) external {
        if (recipient == address(0)) revert InvalidAddress();
        if (block.timestamp < lastFaucetClaim[recipient] + faucetCooldown) {
            revert FaucetCooldown();
        }
        if (balanceOf(address(this)) < faucetAmount) revert FaucetEmpty();

        lastFaucetClaim[recipient] = block.timestamp;
        _transfer(address(this), recipient, faucetAmount);
        emit FaucetClaimed(recipient, faucetAmount);
    }

    function setPartner(address account, bool enabled) external onlyOwner {
        if (account == address(0)) revert InvalidAddress();
        partners[account] = enabled;
        emit PartnerUpdated(account, enabled);
    }

    function setReserveOperator(address account, bool enabled) external onlyOwner {
        if (account == address(0)) revert InvalidAddress();
        reserveOperators[account] = enabled;
        emit ReserveOperatorUpdated(account, enabled);
    }

    function freeze(address account, bool isFrozen) external onlyOwner {
        if (account == address(0)) revert InvalidAddress();
        frozen[account] = isFrozen;
        emit WalletFrozen(account, isFrozen);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function _mintFor(address partner, address recipient, uint256 amount) internal {
        if (amount == 0) revert InvalidAmount();
        if (mintingCredit[partner] < amount) revert InsufficientMintCredit();

        mintingCredit[partner] -= amount;
        _mint(recipient, amount);
        if (totalSupply() > reserve) revert InsufficientReserve();
        emit AfriKESMinted(partner, recipient, amount);
    }

    function _requireNotFrozen(address account) internal view {
        if (frozen[account]) revert FrozenWallet();
    }

    function _update(address from, address to, uint256 amount) internal override {
        _requireNotPaused();
        if (from != address(0)) _requireNotFrozen(from);
        if (to != address(0)) _requireNotFrozen(to);
        super._update(from, to, amount);
    }

    modifier onlyReserveOperator() {
        if (!reserveOperators[msg.sender]) revert NotReserveOperator();
        _;
    }

    modifier onlyPartner() {
        if (!partners[msg.sender]) revert NotPartner();
        _;
    }
}
