// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";

// --- Custom Errors ---
error NotAdmin();
error NotRegistered();
error InvalidState();
error EmptyCID();
error PhaseNotEnded();
error PhaseHasEnded();
error NoValidBids();
error NoUserNFT();
error AlreadyRegistered();
error BidExists();
error NoCommit();
error AlreadyRevealed();
error NotRevealed();
error CommitMismatch();
error IdExists(string id);
error NotFound(string id);
error ZeroAddress();
error ProcurementHasEnded();
error NotAllowedForNonTender(); // Error baru untuk non-tender

/**
 * @title BlindProcurement
 * @dev Kontrak untuk proses pengadaan buta (blind procurement).
 */
contract BlindProcurement is Ownable {
    // --- Events ---
    event ProcurementCreated(string indexed procurementId, address indexed admin, uint256 endTime, bool isTender);
    event WinnerDeclared(string indexed procurementId, address winner, uint256 winningBid);

    // --- Enums ---
    enum ProcurementState { RegistrationOpen, CommitPhase, RevealPhase, Evaluation, Ended, Cancelled }
    enum EvaluationStatus { NotEvaluated, Qualified, Disqualified }

    // --- Structs ---
    struct Bid {
        bytes32 commitment;
        bool revealed;
        uint256 amount;
        string secret;
    }

    struct BidderEvaluation {
        EvaluationStatus status;
        string reason;
    }

    // --- State Variables ---
    string public procurementId;
    string public tenderDocumentCid;
    address public immutable admin;
    address public immutable adminNFTAddress;
    address public immutable userNFTAddress;
    bool public immutable isTender; // <--- Tambahkan variabel ini

    ProcurementState public state;
    mapping(address => Bid) public bids;
    mapping(address => bool) public isRegistered;
    address[] public registeredBidders; // Untuk Tender, bisa menyimpan banyak
    address private winnerNonTender; // <--- Tambahkan variabel ini untuk menyimpan pemenang Non-Tender
    mapping(address => BidderEvaluation) public bidderEvaluations;

    address public winner;
    uint256 public winningBid;

    uint256 public commitPhaseEndTime;
    uint256 public revealPhaseEndTime;
    uint256 public immutable procurementEndTime;

    // --- Modifiers ---
    modifier beforeProcurementEnd() {
        if (block.timestamp >= procurementEndTime) {
            revert ProcurementHasEnded();
        }
        _;
    }

    modifier onlyAdmin() {
        if (IERC721(adminNFTAddress).balanceOf(msg.sender) == 0 && msg.sender != owner()) {
            revert NotAdmin();
        }
        _;
    }

    modifier onlyRegisteredBidder() {
        if (!isRegistered[msg.sender]) { revert NotRegistered(); }
        _;
    }

    modifier inState(ProcurementState expectedState) {
        if (state != expectedState) { revert InvalidState(); }
        _;
    }

    // --- Constructor ---
    constructor(
        string memory _procurementId,
        string memory _initialTenderDocumentCid,
        address _adminNFTAddress,
        address _userNFTAddress,
        uint256 _procurementEndTime,
        bool _isTender // <--- Tambahkan parameter ini
    ) Ownable(msg.sender) {
        require(_procurementEndTime > block.timestamp, "End time must be in the future");

        procurementId = _procurementId;
        tenderDocumentCid = _initialTenderDocumentCid;
        admin = msg.sender;
        adminNFTAddress = _adminNFTAddress;
        userNFTAddress = _userNFTAddress;
        procurementEndTime = _procurementEndTime;
        isTender = _isTender; // <--- Simpan nilai jenis pengadaan

        state = ProcurementState.RegistrationOpen;
        // Emit event dengan informasi jenis pengadaan
        emit ProcurementCreated(procurementId, msg.sender, _procurementEndTime, _isTender);
    }

    // --- Admin Functions ---
    function updateTenderDocument(string memory newCid) external onlyAdmin beforeProcurementEnd {
        if (bytes(newCid).length == 0) { revert EmptyCID(); }
        tenderDocumentCid = newCid;
    }

    function closeRegistration() external onlyAdmin beforeProcurementEnd inState(ProcurementState.RegistrationOpen) {
        state = ProcurementState.CommitPhase;
        commitPhaseEndTime = block.timestamp + 2 days;
    }

    function endCommitPhase() external onlyAdmin beforeProcurementEnd inState(ProcurementState.CommitPhase) {
        if (block.timestamp > commitPhaseEndTime) { revert PhaseNotEnded(); }
        state = ProcurementState.RevealPhase;
        revealPhaseEndTime = block.timestamp + 2 days;
    }

    function endRevealPhase() external onlyAdmin beforeProcurementEnd inState(ProcurementState.RevealPhase) {
        if (block.timestamp > revealPhaseEndTime) { revert PhaseNotEnded(); }
        state = ProcurementState.Evaluation;
    }

    function evaluateBidder(address bidder, bool isQualified, string memory reason) external onlyAdmin beforeProcurementEnd inState(ProcurementState.Evaluation) {
        if (!isRegistered[bidder]) { revert NotRegistered(); }
        if (!bids[bidder].revealed) { revert NotRevealed(); }

        bidderEvaluations[bidder] = BidderEvaluation({
            status: isQualified ? EvaluationStatus.Qualified : EvaluationStatus.Disqualified,
            reason: reason
        });
    }

    // Finalize dan Cancel tidak dibatasi oleh procurementEndTime
    function finalizeEvaluation() external onlyAdmin inState(ProcurementState.Evaluation) {
        address potentialWinner = address(0);
        uint256 lowestBid = type(uint256).max;

        for (uint i = 0; i < registeredBidders.length; i++) {
            address bidder = registeredBidders[i];
            if (bidderEvaluations[bidder].status == EvaluationStatus.Qualified) {
                Bid storage bid = bids[bidder];
                if (bid.amount < lowestBid) {
                    potentialWinner = bidder;
                    lowestBid = bid.amount;
                }
            }
        }

        state = ProcurementState.Ended;

        if (potentialWinner == address(0)) {
             emit WinnerDeclared(procurementId, address(0), 0);
        } else {
            winner = potentialWinner;
            winningBid = lowestBid;
            emit WinnerDeclared(procurementId, winner, winningBid);
        }
    }

    function cancelProcurement() external onlyAdmin {
        if (state == ProcurementState.Ended || state == ProcurementState.Cancelled) {
            revert InvalidState();
        }
        state = ProcurementState.Cancelled;
    }

    // --- User Functions ---
    function register() external inState(ProcurementState.RegistrationOpen) beforeProcurementEnd {
        if (IERC721(userNFTAddress).balanceOf(msg.sender) == 0) { revert NoUserNFT(); }
        if (isRegistered[msg.sender]) { revert AlreadyRegistered(); }

        if (!isTender) {
            require(registeredBidders.length == 0, "Only one participant allowed for Non-Tender");
            isRegistered[msg.sender] = true;
            registeredBidders.push(msg.sender); // Masih gunakan array untuk konsistensi
            // --- Akhir Logika Non-Tender ---
        } else {
            // --- Logika untuk Tender (default) ---
            isRegistered[msg.sender] = true;
            registeredBidders.push(msg.sender);
            // --- Akhir Logika Tender ---
        }
    }

    function commitBid(bytes32 commitment) external onlyRegisteredBidder inState(ProcurementState.CommitPhase) beforeProcurementEnd {
        if (block.timestamp >= commitPhaseEndTime) { revert PhaseHasEnded(); }
        if (bids[msg.sender].commitment != bytes32(0)) { revert BidExists(); }

        bids[msg.sender].commitment = commitment;
    }

    function revealBid(uint256 amount, string memory secret) external onlyRegisteredBidder inState(ProcurementState.RevealPhase) beforeProcurementEnd {
        if (block.timestamp >= revealPhaseEndTime) { revert PhaseHasEnded(); }
        Bid storage bid = bids[msg.sender];
        if (bid.commitment == bytes32(0)) { revert NoCommit(); }
        if (bid.revealed) { revert AlreadyRevealed(); }

        bytes32 expectedCommitment = keccak256(abi.encodePacked(amount, secret));
        if (bid.commitment != expectedCommitment) { revert CommitMismatch(); }

        bid.revealed = true;
        bid.amount = amount;
        bid.secret = secret;
    }

    // --- View Functions ---
    function getRegisteredBidders() external view returns (address[] memory) {
        return registeredBidders;
    }
}