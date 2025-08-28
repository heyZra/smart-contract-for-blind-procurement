// test.ts
import { expect } from "chai";
import hre from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-toolbox-viem/network-helpers";
import { getAddress } from "viem";

describe("AdminNFT (viem)", function () {
  const MAX_SUPPLY = 100n; // Gunakan BigInt (n) untuk nilai numerik besar

  // Fixture untuk men-deploy kontrak. Ini akan dijalankan sekali sebelum semua tes.
  async function deployAdminNFTFixture() {
    const [owner, addr1, addr2] = await hre.viem.getWalletClients();
    const publicClient = await hre.viem.getPublicClient();

    const adminNft = await hre.viem.deployContract("AdminNFT", [MAX_SUPPLY]);

    return { adminNft, owner, addr1, addr2, publicClient };
  }

  describe("Deployment", function () {
    it("Harus mengatur owner yang benar", async function () {
      const { adminNft, owner } = await loadFixture(deployAdminNFTFixture);
      const contractOwner = await adminNft.read.owner();
      expect(contractOwner).to.equal(getAddress(owner.account.address));
    });

    it("Harus mengatur max supply dengan benar", async function () {
      const { adminNft } = await loadFixture(deployAdminNFTFixture);
      expect(await adminNft.read.MAX_SUPPLY()).to.equal(MAX_SUPPLY);
    });
  });

  describe("Minting", function () {
    it("Harus mengizinkan owner untuk mint sebuah NFT", async function () {
      const { adminNft, owner, addr1, publicClient } = await loadFixture(
        deployAdminNFTFixture
      );

      // Melakukan transaksi `mint`
      const hash = await adminNft.write.mint([addr1.account.address], {
        account: owner.account,
      });
      await publicClient.waitForTransactionReceipt({ hash });

      // Verifikasi event
      const mintEvents = await adminNft.getEvents.AdminNFTMinted();
      expect(mintEvents).to.have.lengthOf(1);
      expect(mintEvents[0].args.to).to.equal(getAddress(addr1.account.address));
      expect(mintEvents[0].args.tokenId).to.equal(1n);

      // Verifikasi state kontrak
      expect(await adminNft.read.balanceOf([addr1.account.address])).to.equal(
        1n
      );
      expect(await adminNft.read.ownerOf([1n])).to.equal(
        getAddress(addr1.account.address)
      );
      expect(await adminNft.read.TOTAL_SUPPLY()).to.equal(1n);
    });

    it("Tidak boleh mengizinkan non-owner untuk mint", async function () {
      const { adminNft, addr1, addr2 } = await loadFixture(
        deployAdminNFTFixture
      );
      await expect(
        adminNft.write.mint([addr2.account.address], { account: addr1.account })
      ).to.be.rejectedWith("OwnableUnauthorizedAccount");
    });

    it("Tidak boleh mint ke alamat yang sudah memiliki NFT", async function () {
      const { adminNft, owner, addr1 } = await loadFixture(
        deployAdminNFTFixture
      );
      await adminNft.write.mint([addr1.account.address], {
        account: owner.account,
      });

      await expect(
        adminNft.write.mint([addr1.account.address], { account: owner.account })
      ).to.be.rejectedWith("Recipient already owns an NFT");
    });
  });

  describe("Burning", function () {
    // Fixture khusus untuk tes burning, agar sudah ada token yang di-mint
    async function deployAndMintFixture() {
      const { adminNft, owner, addr1, addr2, publicClient } = await loadFixture(
        deployAdminNFTFixture
      );
      await adminNft.write.mint([addr1.account.address], {
        account: owner.account,
      });
      await adminNft.write.mint([addr2.account.address], {
        account: owner.account,
      });
      return { adminNft, owner, addr1, addr2, publicClient };
    }

    it("Harus mengizinkan owner untuk force burn sebuah NFT", async function () {
      const { adminNft, owner, addr1, publicClient } = await loadFixture(
        deployAndMintFixture
      );
      const tokenId = await adminNft.read.addressRegistered([
        addr1.account.address,
      ]);

      const hash = await adminNft.write.forceBurn([addr1.account.address], {
        account: owner.account,
      });
      await publicClient.waitForTransactionReceipt({ hash });

      const burnEvents = await adminNft.getEvents.AdminNFTBurned();
      expect(burnEvents).to.have.lengthOf(1);
      expect(burnEvents[0].args.owner).to.equal(
        getAddress(addr1.account.address)
      );
      expect(burnEvents[0].args.tokenId).to.equal(tokenId);

      expect(await adminNft.read.TOTAL_SUPPLY()).to.equal(1n);
      expect(await adminNft.read.balanceOf([addr1.account.address])).to.equal(
        0n
      );
      await expect(adminNft.read.ownerOf([tokenId])).to.be.rejectedWith(
        "ERC721NonexistentToken"
      );
    });

    // ===== BLOK KODE YANG DIPERBAIKI =====
    it("Harus mengupdate array allMintedAddresses dengan benar saat burn", async function () {
      const { adminNft, owner, addr1, addr2 } = await loadFixture(
        deployAndMintFixture
      );

      // --- Sebelum Burn ---
      // Dapatkan total alamat yang sudah di-mint
      let totalBefore = await adminNft.read.getTotalMintedAddresses();
      expect(totalBefore).to.equal(2n);

      // Ambil setiap alamat satu per satu menggunakan loop
      let mintedAddressesBefore = [];
      for (let i = 0n; i < totalBefore; i++) {
        mintedAddressesBefore.push(await adminNft.read.allMintedAddresses([i]));
      }

      expect(mintedAddressesBefore[0]).to.equal(
        getAddress(addr1.account.address)
      );
      expect(mintedAddressesBefore[1]).to.equal(
        getAddress(addr2.account.address)
      );

      // Burn alamat pertama
      await adminNft.write.forceBurn([addr1.account.address], {
        account: owner.account,
      });

      // --- Sesudah Burn ---
      // Dapatkan total alamat yang baru
      const totalAfter = await adminNft.read.getTotalMintedAddresses();
      expect(totalAfter).to.equal(1n);

      // Ambil lagi alamat yang tersisa
      let mintedAddressesAfter = [];
      for (let i = 0n; i < totalAfter; i++) {
        mintedAddressesAfter.push(await adminNft.read.allMintedAddresses([i]));
      }

      // Verifikasi bahwa hanya addr2 yang tersisa dan berada di posisi pertama
      expect(mintedAddressesAfter).to.have.lengthOf(1);
      expect(mintedAddressesAfter[0]).to.equal(
        getAddress(addr2.account.address)
      );
    });
  });
});
