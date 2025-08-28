    // SPDX-License-Identifier: MIT
    pragma solidity ^0.8.20;

    import "@openzeppelin/contracts/access/Ownable.sol";
    import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
    import "./BlindProcurement.sol";


    /**
    * @title ProcurementFactory
    * @dev Factory untuk membuat kontrak-kontrak BlindProcurement dengan jenis Tender dan Non-Tender.
    * Menggunakan penyimpanan terpisah untuk efisiensi gas.
    */
    contract ProcurementFactory is Ownable {
        // Struct dari library dipindahkan ke sini
        struct ProcurementInfo {
            string procurementId;
            address contractAddress;
            address creator;
            uint256 createdAt;
            bool isTender; // true = Tender, false = Non-Tender
        }

        // --- State Variables ---
        address[] public allProcurementContracts;
        address[] public tenderProcurements;
        address[] public nonTenderProcurements;
        
        mapping(string => address) public procurementIdToAddress;
        mapping(address => ProcurementInfo) public procurementInfo;
        
        address public adminNFTContractAddress;
        address public userNFTContractAddress;

        // --- Events ---
        event ProcurementContractCreated(
            string indexed id,
            address indexed contractAddr,
            address indexed creator,
            bool isTender
        );
        event AdminNFTContractUpdated(address newAddr);
        event UserNFTContractUpdated(address newAddr);

        // --- Modifiers ---
        modifier onlyAdmin() {
            if (msg.sender != owner() && (adminNFTContractAddress == address(0) || IERC721(adminNFTContractAddress).balanceOf(msg.sender) == 0)) {
                revert NotAdmin();
            }
            _;
        }

        // --- Constructor ---
        constructor(address _adminNFTAddress, address _userNFTAddress) Ownable(msg.sender) {
            if (_adminNFTAddress == address(0) || _userNFTAddress == address(0)) {
                revert ZeroAddress();
            }
            adminNFTContractAddress = _adminNFTAddress;
            userNFTContractAddress = _userNFTAddress;
            emit AdminNFTContractUpdated(_adminNFTAddress);
            emit UserNFTContractUpdated(_userNFTAddress);
        }

        // --- Factory Function ---
        function createProcurement(
            string memory _procurementId,
            string memory _initialTenderDocumentCid,
            uint256 _procurementEndTime,
            bool _isTender // true = Tender, false = Non-Tender
        ) external onlyAdmin returns (address) {
            // Pengecekan ID dilakukan langsung di sini, lebih efisien
            if (procurementIdToAddress[_procurementId] != address(0)) {
                revert IdExists(_procurementId);
            }

            BlindProcurement newProcurement = new BlindProcurement(
                _procurementId,
                _initialTenderDocumentCid,
                adminNFTContractAddress,
                userNFTContractAddress,
                _procurementEndTime,
                _isTender // <<== Tambahkan ini
            );

            address contractAddress = address(newProcurement);

            // Simpan ke semua daftar
            allProcurementContracts.push(contractAddress);
            
            // Simpan ke daftar terpisah berdasarkan jenis
            if (_isTender) {
                tenderProcurements.push(contractAddress);
            } else {
                nonTenderProcurements.push(contractAddress);
            }

            procurementIdToAddress[_procurementId] = contractAddress;

            procurementInfo[contractAddress] = ProcurementInfo({
                procurementId: _procurementId,
                contractAddress: contractAddress,
                creator: msg.sender,
                createdAt: block.timestamp,
                isTender: _isTender
            });

            emit ProcurementContractCreated(_procurementId, contractAddress, msg.sender, _isTender);
            return contractAddress;
        }

        // --- View Functions (Tanpa Looping) ---
        function getAllProcurements() external view returns (ProcurementInfo[] memory) {
            return _getProcurementsFromArray(allProcurementContracts);
        }

        function getAllTender() external view returns (ProcurementInfo[] memory) {
            return _getProcurementsFromArray(tenderProcurements);
        }

        function getAllNonTender() external view returns (ProcurementInfo[] memory) {
            return _getProcurementsFromArray(nonTenderProcurements);
        }

        // Helper function untuk menghindari duplikasi kode
        function _getProcurementsFromArray(address[] memory addresses) internal view returns (ProcurementInfo[] memory) {
            ProcurementInfo[] memory result = new ProcurementInfo[](addresses.length);
            for (uint i = 0; i < addresses.length; i++) {
                result[i] = procurementInfo[addresses[i]];
            }
            return result;
        }

        function getProcurementById(string memory _id) external view returns (ProcurementInfo memory) {
            address contractAddress = procurementIdToAddress[_id];
            if (contractAddress == address(0)) {
                revert NotFound(_id);
            }
            return procurementInfo[contractAddress];
        }

        function getTotalProcurements() external view returns (uint256) {
            return allProcurementContracts.length;
        }

        function getTotalTender() external view returns (uint256) {
            return tenderProcurements.length;
        }

        function getTotalNonTender() external view returns (uint256) {
            return nonTenderProcurements.length;
        }

        // --- Admin Functions ---
        function setAdminNFTContract(address _adminNFTAddress) external onlyOwner {
            if (_adminNFTAddress == address(0)) { revert ZeroAddress(); }
            adminNFTContractAddress = _adminNFTAddress;
            emit AdminNFTContractUpdated(_adminNFTAddress);
        }

        function setUserNFTContract(address _userNFTAddress) external onlyOwner {
            if (_userNFTAddress == address(0)) { revert ZeroAddress(); }
            userNFTContractAddress = _userNFTAddress;
            emit UserNFTContractUpdated(_userNFTAddress);
        }
    }
