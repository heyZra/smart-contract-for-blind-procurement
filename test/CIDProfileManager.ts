import { expect } from "chai";
import hre from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-toolbox-viem/network-helpers";
import { getAddress } from "viem";

describe("CIDProfileManager (viem)", function () {
  // Fixture untuk men-deploy kontrak AdminNFT dan CIDProfileManager
  async function deployManagerFixture() {
    const [owner, admin, user1, user2] = await hre.viem.getWalletClients();
    const publicClient = await hre.viem.getPublicClient();

    // 1. Deploy AdminNFT
    const adminNft = await hre.viem.deployContract("AdminNFT", [10n]);

    // 2. Deploy CIDProfileManager dengan alamat AdminNFT
    const profileManager = await hre.viem.deployContract("CIDProfileManager", [
      adminNft.address,
    ]);

    // 3. Mint sebuah AdminNFT ke `admin` untuk pengujian
    await adminNft.write.mint([admin.account.address], {
      account: owner.account,
    });

    return {
      profileManager,
      adminNft,
      owner,
      admin,
      user1,
      user2,
      publicClient,
    };
  }

  describe("Deployment", function () {
    it("Harus mengatur alamat AdminNFT dengan benar", async function () {
      const { profileManager, adminNft } = await loadFixture(
        deployManagerFixture
      );
      expect(await profileManager.read.adminNFTContract()).to.equal(
        getAddress(adminNft.address)
      );
    });
  });

  describe("Profile Management", function () {
    it("Harus mengizinkan pengguna untuk membuat profil baru", async function () {
      const { profileManager, user1, publicClient } = await loadFixture(
        deployManagerFixture
      );
      const cid = "Qm...NewProfile";

      // Lakukan transaksi dan tunggu konfirmasi
      const hash = await profileManager.write.updateMyProfileCID([cid], {
        account: user1.account,
      });
      await publicClient.waitForTransactionReceipt({ hash });

      // Ambil dan verifikasi event
      const profileCreatedEvents =
        await profileManager.getEvents.ProfileCreated();
      expect(profileCreatedEvents).to.have.lengthOf(1);
      expect(profileCreatedEvents[0].args.userAddress).to.equal(
        getAddress(user1.account.address)
      );
      expect(profileCreatedEvents[0].args.profileDetailCid).to.equal(cid);

      // Verifikasi state
      const profile = await profileManager.read.getProfileByAddress([
        user1.account.address,
      ]);
      expect(profile.profileDetailCid).to.equal(cid);
      expect(profile.isVerified).to.equal(false);
      expect(profile.isAdmin).to.equal(false);
      expect(await profileManager.read.getTotalProfiles()).to.equal(1n);
    });

    it("Harus mengizinkan pengguna untuk mengupdate profil yang ada", async function () {
      const { profileManager, user1, publicClient } = await loadFixture(
        deployManagerFixture
      );
      const initialCid = "Qm...Initial";
      const updatedCid = "Qm...Updated";

      // Buat profil dulu
      await profileManager.write.updateMyProfileCID([initialCid], {
        account: user1.account,
      });

      // Lakukan transaksi update dan tunggu konfirmasi
      const hash = await profileManager.write.updateMyProfileCID([updatedCid], {
        account: user1.account,
      });
      await publicClient.waitForTransactionReceipt({ hash });

      // Ambil dan verifikasi event
      const profileUpdatedEvents =
        await profileManager.getEvents.ProfileCIDUpdated();
      expect(profileUpdatedEvents).to.have.lengthOf(1);
      expect(profileUpdatedEvents[0].args.userAddress).to.equal(
        getAddress(user1.account.address)
      );
      expect(profileUpdatedEvents[0].args.profileDetailCid).to.equal(
        updatedCid
      );

      // Verifikasi state
      const profile = await profileManager.read.getProfileByAddress([
        user1.account.address,
      ]);
      expect(profile.profileDetailCid).to.equal(updatedCid);
    });
  });

  describe("Admin Functions", function () {
    // Fixture untuk tes admin, agar profil sudah dibuat
    async function deployWithProfileFixture() {
      const fixtures = await loadFixture(deployManagerFixture);
      await fixtures.profileManager.write.updateMyProfileCID(["Qm...TestCID"], {
        account: fixtures.user1.account,
      });
      return fixtures;
    }

    it("Harus mengizinkan admin (pemegang NFT) untuk mengupdate status verifikasi", async function () {
      const { profileManager, admin, user1, publicClient } = await loadFixture(
        deployWithProfileFixture
      );

      const hash = await profileManager.write.updateVerifiedStatus(
        [user1.account.address, true],
        { account: admin.account }
      );
      await publicClient.waitForTransactionReceipt({ hash });

      const verifiedEvents =
        await profileManager.getEvents.VerifiedStatusUpdated();
      expect(verifiedEvents).to.have.lengthOf(1);
      expect(verifiedEvents[0].args.userAddress).to.equal(
        getAddress(user1.account.address)
      );
      expect(verifiedEvents[0].args.isVerified).to.equal(true);

      const profile = await profileManager.read.getProfileByAddress([
        user1.account.address,
      ]);
      expect(profile.isVerified).to.equal(true);
    });

    it("Harus mengizinkan owner kontrak untuk mengupdate status verifikasi", async function () {
      const { profileManager, owner, user1 } = await loadFixture(
        deployWithProfileFixture
      );

      await expect(
        profileManager.write.updateVerifiedStatus(
          [user1.account.address, true],
          { account: owner.account }
        )
      ).to.not.be.rejected;
    });

    it("Tidak boleh mengizinkan non-admin untuk mengupdate status verifikasi", async function () {
      const { profileManager, user1, user2 } = await loadFixture(
        deployWithProfileFixture
      );

      await expect(
        profileManager.write.updateVerifiedStatus(
          [user1.account.address, true],
          {
            account: user2.account,
          }
        )
      ).to.be.rejectedWith("NotAuthorized");
    });

    it("Harus mengizinkan HANYA owner untuk mengupdate status admin", async function () {
      const { profileManager, owner, admin, user1, publicClient } =
        await loadFixture(deployWithProfileFixture);

      // Owner harus bisa
      const hash = await profileManager.write.updateAdminStatus(
        [user1.account.address, true],
        { account: owner.account }
      );
      await publicClient.waitForTransactionReceipt({ hash });

      const adminEvents = await profileManager.getEvents.AdminStatusUpdated();
      expect(adminEvents).to.have.lengthOf(1);
      expect(adminEvents[0].args.userAddress).to.equal(
        getAddress(user1.account.address)
      );
      expect(adminEvents[0].args.isAdmin).to.equal(true);

      // Admin (pemegang NFT) tidak boleh bisa
      await expect(
        profileManager.write.updateAdminStatus([user1.account.address, false], {
          account: admin.account,
        })
      ).to.be.rejectedWith("OwnableUnauthorizedAccount");
    });
  });
});
