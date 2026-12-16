// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/// @title AfriKES: a Kenya Shilling stablecoin prototype (testnet only)
/// @notice 1 AfriKES = 1 KES. Tokens exist only against shillings recorded in `reserve`.
/// @dev Invariant: totalSupply() + all unminted credit == reserve, so supply never exceeds reserve.
contract AfriKES is ERC20, AccessControl, Pausable {
    /// @notice Records shilling deposits. Held by the payment-rail server, which has no admin rights.
    bytes32 public constant OPERATOR_ROLE = keccak256("OPERATOR_ROLE");

    uint256 public constant FAUCET_AMOUNT = 1_000_00; // 1,000.00 AfriKES
    uint256 public constant FAUCET_COOLDOWN = 1 hours;

    /// @notice Shillings held in reserve, in cents.
    uint256 public reserve;
    /// @notice Deposited shillings not yet minted. The faucet pool is the credit of this contract.
    mapping(address => uint256) public mintCredit;
    mapping(address => bool) public isPartner;
    mapping(address => bool) public isFrozen;
    mapping(address => uint256) public nextClaimAt;
    /// @notice Payment references already used, so one payment can never be counted twice.
    mapping(bytes32 => bool) public usedRef;

    address[] private _partners;

    event DepositConfirmed(address indexed partner, uint256 amount, string paymentRef);
    event Minted(address indexed partner, uint256 amount);
    event Redeemed(address indexed holder, uint256 amount, string payoutRef);
    event FaucetClaimed(address indexed to, uint256 amount);
    event PartnerSet(address indexed partner, bool approved);
    event WalletFrozen(address indexed wallet, bool frozen);

    error NotPartner(address wallet);
    error NotEnoughDeposited(uint256 requested, uint256 available);
    error ReserveCapExceeded(uint256 supply, uint256 reserve);
    error PaymentAlreadyUsed(string paymentRef);
    error FaucetCooldown(uint256 availableAt);
    error FaucetEmpty();
    error WalletIsFrozen(address wallet);
    error ZeroAmount();
    error ZeroAddress();

    constructor(address admin, address operator, address firstPartner) ERC20("AfriKES", "AfriKES") {
        if (admin == address(0) || operator == address(0)) revert ZeroAddress();
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(OPERATOR_ROLE, operator);
        if (firstPartner != address(0)) _setPartner(firstPartner, true);
    }

    /// @dev Two decimals: the smallest unit is one cent, the same as the shilling.
    function decimals() public pure override returns (uint8) {
        return 2;
    }

    // ------------------------------------------------------------- shillings in

    /// @notice Record a shilling payment. `partner` may then mint exactly this amount.
    /// @dev Pass this contract's own address as `partner` to fund the faucet pool.
    function confirmDeposit(address partner, uint256 amount, string calldata paymentRef)
        external
        onlyRole(OPERATOR_ROLE)
        whenNotPaused
    {
        if (amount == 0) revert ZeroAmount();
        if (partner != address(this) && !isPartner[partner]) revert NotPartner(partner);
        bytes32 key = keccak256(bytes(paymentRef));
        if (usedRef[key]) revert PaymentAlreadyUsed(paymentRef);
        usedRef[key] = true;
        reserve += amount;
        mintCredit[partner] += amount;
        emit DepositConfirmed(partner, amount, paymentRef);
    }

    /// @notice Approved partners mint up to the shillings they have paid in.
    function mint(uint256 amount) external {
        if (!isPartner[msg.sender]) revert NotPartner(msg.sender);
        if (amount == 0) revert ZeroAmount();
        uint256 available = mintCredit[msg.sender];
        if (amount > available) revert NotEnoughDeposited(amount, available);
        mintCredit[msg.sender] = available - amount;
        _mint(msg.sender, amount);
        emit Minted(msg.sender, amount);
    }

    // ------------------------------------------------------------ shillings out

    /// @notice Burn AfriKES and release the same number of shillings from the reserve.
    /// @param payoutRef Opaque reference. Never put a phone number here: it is public.
    function redeem(uint256 amount, string calldata payoutRef) external {
        if (amount == 0) revert ZeroAmount();
        _burn(msg.sender, amount);
        reserve -= amount;
        emit Redeemed(msg.sender, amount, payoutRef);
    }

    // ------------------------------------------------------------------- faucet

    /// @notice Send test AfriKES to any wallet, once per cooldown. Anyone may call this.
    function claimFaucet(address to) external {
        if (block.timestamp < nextClaimAt[to]) revert FaucetCooldown(nextClaimAt[to]);
        uint256 pool = mintCredit[address(this)];
        if (pool < FAUCET_AMOUNT) revert FaucetEmpty();
        nextClaimAt[to] = block.timestamp + FAUCET_COOLDOWN;
        mintCredit[address(this)] = pool - FAUCET_AMOUNT;
        _mint(to, FAUCET_AMOUNT);
        emit FaucetClaimed(to, FAUCET_AMOUNT);
    }

    // -------------------------------------------------------------------- admin

    function setPartner(address partner, bool approved) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _setPartner(partner, approved);
    }

    function setFrozen(address wallet, bool frozen) external onlyRole(DEFAULT_ADMIN_ROLE) {
        isFrozen[wallet] = frozen;
        emit WalletFrozen(wallet, frozen);
    }

    function pause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _unpause();
    }

    // -------------------------------------------------------------------- views

    function partners() external view returns (address[] memory) {
        return _partners;
    }

    // ----------------------------------------------------------------- internal

    function _setPartner(address partner, bool approved) private {
        if (partner == address(0)) revert ZeroAddress();
        if (isPartner[partner] == approved) return;
        isPartner[partner] = approved;
        if (approved) {
            _partners.push(partner);
        } else {
            uint256 last = _partners.length - 1;
            for (uint256 i = 0; i <= last; i++) {
                if (_partners[i] == partner) {
                    _partners[i] = _partners[last];
                    _partners.pop();
                    break;
                }
            }
        }
        emit PartnerSet(partner, approved);
    }

    /// @dev Every mint, transfer and burn passes through here.
    function _update(address from, address to, uint256 value) internal override whenNotPaused {
        if (isFrozen[from]) revert WalletIsFrozen(from);
        if (isFrozen[to]) revert WalletIsFrozen(to);
        super._update(from, to, value);
        if (from == address(0) && totalSupply() > reserve) revert ReserveCapExceeded(totalSupply(), reserve);
    }
}
