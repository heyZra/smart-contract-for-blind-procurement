import { expect } from "chai";
import hre from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-toolbox-viem/network-helpers";
import { getAddress } from "viem";

describe("UserNFT (viem)", function () {
  const ADMIN_MAX_SUPPLY = 10n;
  const USER_MAX_SUPPLY = 100n;

  // Fixture untuk men-deploy kedua kontrak
  async function deployContractsFixture() {
    const [owner, adminHolder, nonAdminHolder, userRecipient] =
      await hre.viem.getWalletClients();

    // 1. Deploy AdminNFT
    const adminNft = await hre.viem.deployContract("AdminNFT", [
      ADMIN_MAX_SUPPLY,
    ]);

    // 2. Deploy UserNFT, berikan alamat AdminNFT
    const userNft = await hre.viem.deployContract("UserNFT", [
      USER_MAX_SUPPLY,
      adminNft.address,
    ]);

    // 3. Mint sebuah AdminNFT ke `adminHolder` untuk pengujian
    await adminNft.write.mint([adminHolder.account.address], {
      account: owner.account,
    });

    return {
      userNft,
      adminNft,
      owner,
      adminHolder,
      nonAdminHolder,
      userRecipient,
    };
  }

  describe("Deployment", function () {
    it("Harus mengatur alamat AdminNFT dengan benar", async function () {
      const { userNft, adminNft } = await loadFixture(deployContractsFixture);
      expect(await userNft.read.adminNFTAddress()).to.equal(
        getAddress(adminNft.address)
      );
    });
  });

  describe("Minting with onlyAdminHolder modifier", function () {
    it("Harus mengizinkan owner UserNFT untuk mint", async function () {
      const { userNft, owner, userRecipient } = await loadFixture(
        deployContractsFixture
      );

      await expect(
        userNft.write.mint([userRecipient.account.address], {
          account: owner.account,
        })
      ).to.not.be.rejected;

      expect(
        await userNft.read.balanceOf([userRecipient.account.address])
      ).to.equal(1n);
    });

    it("Harus mengizinkan pemegang AdminNFT untuk mint", async function () {
      const { userNft, adminHolder, userRecipient } = await loadFixture(
        deployContractsFixture
      );

      await expect(
        userNft.write.mint([userRecipient.account.address], {
          account: adminHolder.account,
        })
      ).to.not.be.rejected;

      expect(
        await userNft.read.balanceOf([userRecipient.account.address])
      ).to.equal(1n);
    });

    it("Tidak boleh mengizinkan alamat tanpa AdminNFT untuk mint", async function () {
      const { userNft, nonAdminHolder, userRecipient } = await loadFixture(
        deployContractsFixture
      );

      await expect(
        userNft.write.mint([userRecipient.account.address], {
          account: nonAdminHolder.account,
        })
      ).to.be.rejectedWith(
        "Not authorized: sender is neither the contract owner nor holds any AdminNFT"
      );
    });
  });

  describe("Burning with onlyAdminHolder modifier", function () {
    // Fixture untuk tes burning, agar sudah ada token yang di-mint
    async function deployAndMintUserNFTFixture() {
      const fixtures = await loadFixture(deployContractsFixture);
      await fixtures.userNft.write.mint(
        [fixtures.userRecipient.account.address],
        { account: fixtures.owner.account }
      );
      return fixtures;
    }

    it("Harus mengizinkan owner UserNFT untuk force burn", async function () {
      const { userNft, owner, userRecipient } = await loadFixture(
        deployAndMintUserNFTFixture
      );

      await expect(
        userNft.write.forceBurn([userRecipient.account.address], {
          account: owner.account,
        })
      ).to.not.be.rejected;

      expect(
        await userNft.read.balanceOf([userRecipient.account.address])
      ).to.equal(0n);
    });

    it("Harus mengizinkan pemegang AdminNFT untuk force burn", async function () {
      const { userNft, adminHolder, userRecipient } = await loadFixture(
        deployAndMintUserNFTFixture
      );

      await expect(
        userNft.write.forceBurn([userRecipient.account.address], {
          account: adminHolder.account,
        })
      ).to.not.be.rejected;

      expect(
        await userNft.read.balanceOf([userRecipient.account.address])
      ).to.equal(0n);
    });

    it("Tidak boleh mengizinkan alamat tanpa AdminNFT untuk force burn", async function () {
      const { userNft, nonAdminHolder, userRecipient } = await loadFixture(
        deployAndMintUserNFTFixture
      );

      await expect(
        userNft.write.forceBurn([userRecipient.account.address], {
          account: nonAdminHolder.account,
        })
      ).to.be.rejectedWith(
        "Not authorized: sender is neither the contract owner nor holds any AdminNFT"
      );
    });
  });
});
