// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
// Impor kontrak AdminNFT untuk mengakses fungsi balanceOf
// Pastikan path ini benar
import "./AdminNFT.sol"; 

contract UserNFT is ERC721, Ownable {
    uint256 private _nextTokenId = 1;
    uint256 public MAX_SUPPLY;
    uint256 public TOTAL_SUPPLY;
    address public adminNFTAddress; 

    // --- Events ---
    event UserNFTMinted(address indexed to, uint256 indexed tokenId);
    event UserNFTBurned(address indexed owner, uint256 indexed tokenId);
    // --- Akhir Events ---

    mapping(address => uint256) public addressRegistered;
    address[] public allMintedAddresses;
    mapping(address => uint256) private _addressIndex; // Lacak indeks alamat
    mapping(address => bool) private _isInAllMinted;
    // --- Akhir Mapping dan Array ---

    constructor(
        uint256 _maxSupply,
        address _adminNFTAddress
    ) 
        ERC721("Verified User", "VU") 
        Ownable(msg.sender) 
    {
        require(_maxSupply > 0, "Max Supply cant be zero");
        require(_adminNFTAddress != address(0), "AdminNFT address cannot be zero");
        MAX_SUPPLY = _maxSupply;
        adminNFTAddress = _adminNFTAddress;
    }

    modifier onlyAdminHolder() { 
        require(
            msg.sender == owner() || 
            AdminNFT(adminNFTAddress).balanceOf(msg.sender) > 0,
            "Not authorized: sender is neither the contract owner nor holds any AdminNFT"
        );
        _;
    }

    // --- Fungsi untuk Mengatur Ulang Alamat AdminNFT (Opsional) ---
    function setAdminNFTAddress(address _newAdminNFTAddress) public onlyOwner {
        require(_newAdminNFTAddress != address(0), "New AdminNFT address cannot be zero");
        adminNFTAddress = _newAdminNFTAddress;
    }
    // --- Akhir Fungsi ---


    // Only Admin Holder (Owner or anyone holding an AdminNFT) can mint new user NFTs
    function mint(address to) public onlyAdminHolder {
        require(TOTAL_SUPPLY < MAX_SUPPLY, "Max Supply Reached");
        require(balanceOf(to) == 0, "Recipient already owns a UserNFT");
        
        TOTAL_SUPPLY++;
        uint256 tokenId = _nextTokenId++;
        addressRegistered[to] = tokenId;
        _safeMint(to, tokenId);

        if (!_isInAllMinted[to]) {
            allMintedAddresses.push(to);
            _addressIndex[to] = allMintedAddresses.length - 1; // Simpan indeks
            _isInAllMinted[to] = true;
        }
        
        emit UserNFTMinted(to, tokenId);
    }

    function forceBurn(address ownerAddress) public onlyAdminHolder { 
        uint256 tokenId = addressRegistered[ownerAddress];
        require(tokenId != 0, "Address does not own an NFT");
        
        // 1. Burn token terlebih dahulu
        _burn(tokenId); 

        // 2. Hapus dari array dengan swap and pop
        uint256 index = _addressIndex[ownerAddress];
        uint256 lastIndex = allMintedAddresses.length - 1;

        if (index != lastIndex) {
            // Tukar dengan elemen terakhir
            address lastAddress = allMintedAddresses[lastIndex];
            allMintedAddresses[index] = lastAddress;
            _addressIndex[lastAddress] = index; // Update indeks alamat terakhir
        }

        // Hapus elemen terakhir
        allMintedAddresses.pop();
        
        // 3. Hapus data terkait dari mapping internal
        delete _addressIndex[ownerAddress];
        delete addressRegistered[ownerAddress]; // Bisa dihapus setelah _burn jika diperlukan oleh logika lain dalam _burn
        delete _isInAllMinted[ownerAddress];
        
        // 4. Emit event
        emit UserNFTBurned(ownerAddress, tokenId);
    }

    // To increase max supply
    function addMaxSupply(uint256 _newMaxSupply) public onlyOwner { 
        require(_newMaxSupply > MAX_SUPPLY, "New supply must be greater than current");
        MAX_SUPPLY = _newMaxSupply;
    }
    
    // --- Fungsi View untuk Daftar Alamat ---
    // Dapatkan jumlah total alamat yang pernah dimint
    function getTotalMintedAddresses() public view returns (uint256) {
        return allMintedAddresses.length;
    }

    function getAllMintedAddresses() public view returns (address[] memory) {
    return allMintedAddresses;
}
}