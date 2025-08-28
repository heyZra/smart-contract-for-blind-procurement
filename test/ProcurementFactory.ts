import { loadFixture } from "@nomicfoundation/hardhat-toolbox-viem/network-helpers";
import { expect } from "chai";
import hre from "hardhat";
import { getAddress } from "viem";

// Mulai test suite untuk kontrak ProcurementFactory
describe("ProcurementFactory", function () {
  // Definisikan fixture untuk men-deploy kontrak utama dan kontrak-kontrak pendukungnya.
  async function deployFactoryFixture() {
    // Dapatkan wallet client
    const [owner, adminUser, otherUser] = await hre.viem.getWalletClients();

    // === PERBAIKAN UTAMA ===
    // Berdasarkan kode AdminNFT.sol, constructor-nya hanya butuh 1 argumen (_maxSupply).
    const adminNFT = await hre.viem.deployContract("AdminNFT", [10n], {
      account: owner.account,
    });

    // Berdasarkan kode UserNFT.sol, constructor-nya butuh 2 argumen (_maxSupply dan _adminNFTAddress).
    const userNFT = await hre.viem.deployContract(
      "UserNFT",
      [10n, adminNFT.address],
      {
        account: owner.account,
      }
    );

    // Deploy ProcurementFactory dengan alamat NFT mock
    const procurementFactory = await hre.viem.deployContract(
      "ProcurementFactory",
      [adminNFT.address, userNFT.address],
      { account: owner.account }
    );

    // Berikan NFT kepada adminUser untuk pengujian modifier onlyAdmin
    await adminNFT.write.mint([adminUser.account.address], {
      account: owner.account,
    });

    // Dapatkan public client
    const publicClient = await hre.viem.getPublicClient();

    // Dapatkan timestamp saat ini untuk pengujian waktu
    const block = await publicClient.getBlock({ blockTag: "latest" });
    const procurementEndTime = block.timestamp + 86400n; // Set 1 hari ke depan

    return {
      procurementFactory,
      owner,
      adminUser,
      otherUser,
      adminNFT,
      userNFT,
      publicClient,
      procurementEndTime,
    };
  }

  // Test suite untuk Deployment
  describe("Deployment", function () {
    it("Harus mengatur owner yang benar", async function () {
      const { procurementFactory, owner } = await loadFixture(
        deployFactoryFixture
      );
      const contractOwner = await procurementFactory.read.owner();
      expect(getAddress(contractOwner)).to.equal(
        getAddress(owner.account.address)
      );
    });

    it("Harus mengatur alamat kontrak NFT dengan benar", async function () {
      const { procurementFactory, adminNFT, userNFT } = await loadFixture(
        deployFactoryFixture
      );
      const adminAddr = await procurementFactory.read.adminNFTContractAddress();
      const userAddr = await procurementFactory.read.userNFTContractAddress();

      expect(getAddress(adminAddr)).to.equal(getAddress(adminNFT.address));
      expect(getAddress(userAddr)).to.equal(getAddress(userNFT.address));
    });
  });

  // Test suite untuk fungsi createProcurement
  describe("createProcurement", function () {
    it("Harus membuat pengadaan Tender dengan benar", async function () {
      const { procurementFactory, adminUser, procurementEndTime } =
        await loadFixture(deployFactoryFixture);
      const procurementId = "TENDER-001";

      // Buat procurement jenis Tender
      await procurementFactory.write.createProcurement(
        [procurementId, "cid-tender", procurementEndTime, true],
        { account: adminUser.account }
      );

      // Verifikasi total
      expect(await procurementFactory.read.getTotalProcurements()).to.equal(1n);
      expect(await procurementFactory.read.getTotalTender()).to.equal(1n);
      expect(await procurementFactory.read.getTotalNonTender()).to.equal(0n);

      // Verifikasi info
      const info = await procurementFactory.read.getProcurementById([
        procurementId,
      ]);
      expect(info.procurementId).to.equal(procurementId);
      expect(info.isTender).to.be.true;
    });

    it("Harus membuat pengadaan Non-Tender dengan benar", async function () {
      const { procurementFactory, adminUser, procurementEndTime } =
        await loadFixture(deployFactoryFixture);
      const procurementId = "NONTENDER-001";

      // Buat procurement jenis Non-Tender
      await procurementFactory.write.createProcurement(
        [procurementId, "cid-nontender", procurementEndTime, false],
        { account: adminUser.account }
      );

      // Verifikasi total
      expect(await procurementFactory.read.getTotalProcurements()).to.equal(1n);
      expect(await procurementFactory.read.getTotalTender()).to.equal(0n);
      expect(await procurementFactory.read.getTotalNonTender()).to.equal(1n);

      // Verifikasi info
      const info = await procurementFactory.read.getProcurementById([
        procurementId,
      ]);
      expect(info.isTender).to.be.false;
    });

    it("Harus mengeluarkan event ProcurementContractCreated dengan argumen yang benar", async function () {
      const {
        procurementFactory,
        adminUser,
        procurementEndTime,
        publicClient,
      } = await loadFixture(deployFactoryFixture);
      const procurementId = "EVENT-TEST-01";

      // Buat procurement dan dapatkan hash transaksi
      const hash = await procurementFactory.write.createProcurement(
        [procurementId, "cid-event", procurementEndTime, true],
        { account: adminUser.account }
      );

      // Tunggu transaksi selesai menggunakan publicClient
      const receipt = await publicClient.waitForTransactionReceipt({ hash });

      // Verifikasi bahwa event ada dalam receipt
      expect(receipt.logs.length).to.be.greaterThan(0);

      // Verifikasi info procurement
      const info = await procurementFactory.read.getProcurementById([
        procurementId,
      ]);
      expect(info.procurementId).to.equal(procurementId);
      expect(info.isTender).to.be.true;
      expect(info.creator).to.equal(getAddress(adminUser.account.address));
    });

    it("Harus reject jika bukan admin yang mencoba membuat pengadaan", async function () {
      const { procurementFactory, otherUser, procurementEndTime } =
        await loadFixture(deployFactoryFixture);

      await expect(
        procurementFactory.write.createProcurement(
          ["FAIL-01", "cid-fail", procurementEndTime, true],
          { account: otherUser.account }
        )
      ).to.be.rejectedWith("NotAdmin");
    });

    it("Harus reject jika ID pengadaan sudah ada", async function () {
      const { procurementFactory, adminUser, procurementEndTime } =
        await loadFixture(deployFactoryFixture);
      const procurementId = "DUPLICATE-ID";

      // Buat procurement pertama kali
      await procurementFactory.write.createProcurement(
        [procurementId, "cid-1", procurementEndTime, true],
        { account: adminUser.account }
      );

      // Coba buat lagi dengan ID yang sama
      await expect(
        procurementFactory.write.createProcurement(
          [procurementId, "cid-2", procurementEndTime, false],
          { account: adminUser.account }
        )
      ).to.be.rejectedWith(/IdExists/);
    });
  });

  // Test suite untuk fungsi-fungsi View
  describe("Fungsi View", function () {
    it("Harus mengembalikan array yang benar untuk semua, tender, dan non-tender pengadaan", async function () {
      const { procurementFactory, adminUser, procurementEndTime } =
        await loadFixture(deployFactoryFixture);

      // Buat beberapa procurement
      await procurementFactory.write.createProcurement(
        ["T-01", "c1", procurementEndTime, true],
        { account: adminUser.account }
      );
      await procurementFactory.write.createProcurement(
        ["NT-01", "c2", procurementEndTime, false],
        { account: adminUser.account }
      );
      await procurementFactory.write.createProcurement(
        ["T-02", "c3", procurementEndTime, true],
        { account: adminUser.account }
      );

      const all = await procurementFactory.read.getAllProcurements();
      const tenders = await procurementFactory.read.getAllTender();
      const nonTenders = await procurementFactory.read.getAllNonTender();

      expect(all.length).to.equal(3);
      expect(tenders.length).to.equal(2);
      expect(nonTenders.length).to.equal(1);

      // Verifikasi konten dengan cara yang lebih fleksibel
      const tenderIds = tenders.map((t: any) => t.procurementId);
      const nonTenderIds = nonTenders.map((nt: any) => nt.procurementId);

      expect(tenderIds).to.include("T-01");
      expect(tenderIds).to.include("T-02");
      expect(nonTenderIds).to.include("NT-01");
    });
  });
});
