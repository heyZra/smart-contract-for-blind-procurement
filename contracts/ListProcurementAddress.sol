// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

contract ListProcurementAddress is Ownable {
    event ProcurementRegistered(address indexed contractAddress, bool isTender, address admin);
    event ProcurementUnregistered(address indexed contractAddress);

    struct ProcurementInfo {
        address procurementAddress;
        bool isTender;
        address admin;
        uint256 registeredAt;
    }

    mapping(address => ProcurementInfo) public registeredProcurements;
    address[] public allProcurementAddresses;
    mapping(address => bool) public isRegistered;
    
    // TAMBAHAN: Mapping untuk melacak indeks alamat di array
    mapping(address => uint256) private addressToIndex;

    constructor(address initialOwner) Ownable(initialOwner) {}

    function registerProcurement(
        address _contractAddress,
        bool _isTender,
        address _admin
    ) external onlyOwner {
        require(_contractAddress != address(0), "Invalid contract address");
        require(!isRegistered[_contractAddress], "Contract already registered");
        
        registeredProcurements[_contractAddress] = ProcurementInfo({
            procurementAddress: _contractAddress,
            isTender: _isTender,
            admin: _admin,
            registeredAt: block.timestamp
        });

        // Simpan indeks sebelum menambahkan ke array
        addressToIndex[_contractAddress] = allProcurementAddresses.length;
        allProcurementAddresses.push(_contractAddress);
        isRegistered[_contractAddress] = true;

        emit ProcurementRegistered(_contractAddress, _isTender, _admin);
    }

    function unregisterProcurement(address _contractAddress) external onlyOwner {
        require(isRegistered[_contractAddress], "Contract not registered");
        
        // --- LOGIKA PENGHAPUSAN DIPERBAIKI ---
        
        // 1. Dapatkan indeks dari alamat yang akan dihapus
        uint256 indexToRemove = addressToIndex[_contractAddress];
        
        // 2. Dapatkan alamat terakhir di array
        address lastAddress = allProcurementAddresses[allProcurementAddresses.length - 1];
        
        // 3. Pindahkan alamat terakhir ke posisi alamat yang akan dihapus
        allProcurementAddresses[indexToRemove] = lastAddress;
        
        // 4. Update indeks dari alamat yang dipindahkan
        addressToIndex[lastAddress] = indexToRemove;
        
        // 5. Hapus elemen terakhir dari array
        allProcurementAddresses.pop();
        
        // Hapus dari mapping
        delete registeredProcurements[_contractAddress];
        delete addressToIndex[_contractAddress]; // Hapus juga dari mapping indeks
        isRegistered[_contractAddress] = false;
        
        emit ProcurementUnregistered(_contractAddress);
    }

    function getTotalProcurements() external view returns (uint256) {
        return allProcurementAddresses.length;
    }

    function getProcurementAddressAtIndex(uint256 index) external view returns (address) {
        require(index < allProcurementAddresses.length, "Index out of bounds");
        return allProcurementAddresses[index];
    }

    function getProcurementInfo(address _contractAddress) external view returns (ProcurementInfo memory) {
        require(isRegistered[_contractAddress], "Contract not registered"); // Tambahkan pengecekan ini
        return registeredProcurements[_contractAddress];
    }
}