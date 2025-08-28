// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";

// Custom Errors
error AdminAddressZero();
error NotAuthorized();
error ProfileNotFound();
error AddressNotRegistered();

contract CIDProfileManager is Ownable {
    struct ProfileDetail {
        string profileDetailCid;
        bool isVerified;    // Status verifikasi
        bool isAdmin;       // Status admin
    }

    // Storage
    mapping(address => ProfileDetail) private _profiles;
    address[] private _registeredAddresses;
    IERC721 public adminNFTContract;

    // Events
    event ProfileCIDUpdated(address indexed userAddress, string profileDetailCid);
    event ProfileCreated(address indexed userAddress, string profileDetailCid);
    event VerifiedStatusUpdated(address indexed userAddress, bool isVerified);
    event AdminStatusUpdated(address indexed userAddress, bool isAdmin);

    constructor(address _adminNFTAddress) Ownable(msg.sender) {
        if (_adminNFTAddress == address(0)) {
            revert AdminAddressZero();
        }
        adminNFTContract = IERC721(_adminNFTAddress);
    }

    // Modifiers
    modifier onlyAdmin() {
        if (msg.sender != owner() && adminNFTContract.balanceOf(msg.sender) == 0) {
            revert NotAuthorized();
        }
        _;
    }

    modifier profileExists(address _address) {
        if (bytes(_profiles[_address].profileDetailCid).length == 0) {
            revert ProfileNotFound();
        }
        _;
    }

    // User Functions
    function updateMyProfileCID(string calldata _profileDetailCid) external {
        if (bytes(_profiles[msg.sender].profileDetailCid).length == 0) {
            // Create new profile
            _profiles[msg.sender] = ProfileDetail({
                profileDetailCid: _profileDetailCid,
                isVerified: false,
                isAdmin: false
            });
            _registeredAddresses.push(msg.sender);
            emit ProfileCreated(msg.sender, _profileDetailCid);
        } else {
            // Update existing profile
            _profiles[msg.sender].profileDetailCid = _profileDetailCid;
            emit ProfileCIDUpdated(msg.sender, _profileDetailCid);
        }
    }

    // Admin Functions
    function updateVerifiedStatus(address _address, bool _isVerified) 
        external 
        onlyAdmin
        profileExists(_address)
    {
        _profiles[_address].isVerified = _isVerified;
        emit VerifiedStatusUpdated(_address, _isVerified);
    }

    function updateAdminStatus(address _address, bool _isAdmin) 
        external 
        onlyOwner
        profileExists(_address)
    {
        _profiles[_address].isAdmin = _isAdmin;
        emit AdminStatusUpdated(_address, _isAdmin);
    }

    // View Functions
    function getMyProfile() external view returns (ProfileDetail memory) {
        return _profiles[msg.sender];
    }

    function getProfileByAddress(address _address) 
        external 
        view 
        profileExists(_address)
        returns (ProfileDetail memory) 
    {
        return _profiles[_address];
    }

    function isAddressRegistered(address _address) external view returns (bool) {
        return bytes(_profiles[_address].profileDetailCid).length > 0;
    }

    function getAllRegisteredAddresses() external view returns (address[] memory) {
        return _registeredAddresses;
    }

    function getTotalProfiles() external view returns (uint256) {
        return _registeredAddresses.length;
    }

    function isVerified(address _address) external view returns (bool) {
        return _profiles[_address].isVerified;
    }

    function isAdmin(address _address) external view returns (bool) {
        return _profiles[_address].isAdmin;
    }

    // Owner Functions
    function setAdminNFTContract(address _adminNFTAddress) external onlyOwner {
        if (_adminNFTAddress == address(0)) {
            revert AdminAddressZero();
        }
        adminNFTContract = IERC721(_adminNFTAddress);
    }
}