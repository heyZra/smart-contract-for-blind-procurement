// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract AdminNFT is ERC721, Ownable {
    uint256 private _nextTokenId = 1;
    uint256 public MAX_SUPPLY;
    uint256 public TOTAL_SUPPLY;

    // --- Events ---
    event AdminNFTMinted(address indexed to, uint256 indexed tokenId);
    event AdminNFTBurned(address indexed owner, uint256 indexed tokenId);
    // --- Akhir Events ---

    mapping(address => uint256) public addressRegistered;
    address[] public allMintedAddresses;
    mapping(address => uint256) private _addressIndex;
    mapping(address => bool) private _isInAllMinted;

    constructor(uint256 _maxSupply) ERC721("AdminNFT", "ADM") Ownable(msg.sender) {
        require(_maxSupply > 0, "Max Supply cant be zero");
        MAX_SUPPLY = _maxSupply;
    }

    function mint(address to) public onlyOwner {
        require(TOTAL_SUPPLY < MAX_SUPPLY, "Max Supply Reached");
        require(balanceOf(to) == 0, "Recipient already owns an NFT");

        TOTAL_SUPPLY++;
        uint256 tokenId = _nextTokenId++;
        addressRegistered[to] = tokenId;
        _safeMint(to, tokenId);

        if (!_isInAllMinted[to]) {
            allMintedAddresses.push(to);
            _addressIndex[to] = allMintedAddresses.length - 1; // Simpan indeks
            _isInAllMinted[to] = true;
        }

        emit AdminNFTMinted(to, tokenId);
    }

    function forceBurn(address ownerAddress) public onlyOwner {
        uint256 tokenId = addressRegistered[ownerAddress];
        require(tokenId != 0, "Address does not own an NFT");
        require(ownerOf(tokenId) == ownerAddress, "Not the owner of this token");

        // Hapus dari array dengan swap and pop
        uint256 index = _addressIndex[ownerAddress];
        uint256 lastIndex = allMintedAddresses.length - 1;

        if (index != lastIndex) {
            address lastAddress = allMintedAddresses[lastIndex];
            allMintedAddresses[index] = lastAddress;
            _addressIndex[lastAddress] = index;
        }
        allMintedAddresses.pop();

        // Hapus data dan burn token
        delete _addressIndex[ownerAddress];
        delete addressRegistered[ownerAddress];
        delete _isInAllMinted[ownerAddress];
        TOTAL_SUPPLY--;
        _burn(tokenId);

        emit AdminNFTBurned(ownerAddress, tokenId);
    }

    function addMaxSupply(uint256 _newMaxSupply) public onlyOwner {
        require(_newMaxSupply > MAX_SUPPLY, "New supply must be greater than current");
        MAX_SUPPLY = _newMaxSupply;
    }

    function getTotalMintedAddresses() public view returns (uint256) {
        return allMintedAddresses.length;
    }

    function getAllMintedAddresses() public view returns (address[] memory) {
    return allMintedAddresses;
}
}