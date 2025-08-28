import { expect } from "chai";
import hre from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-toolbox-viem/network-helpers";
import { getAddress } from "viem";

describe("ListProcurementAddress (viem)", function () {
  // Fixture untuk men-deploy kontrak
  async function deployListProcurementAddressFixture() {
    const [owner, addr1, addr2] = await hre.viem.getWalletClients();
    const publicClient = await hre.viem.getPublicClient();

    // Deploy ListProcurementAddress dengan owner
    const listProcurement = await hre.viem.deployContract(
      "ListProcurementAddress",
      [owner.account.address]
    );

    return {
      listProcurement,
      owner,
      addr1,
      addr2,
      publicClient,
    };
  }

  describe("Deployment", function () {
    it("Harus mengatur owner yang benar", async function () {
      const { listProcurement, owner } = await loadFixture(
        deployListProcurementAddressFixture
      );
      const contractOwner = await listProcurement.read.owner();
      expect(contractOwner).to.equal(getAddress(owner.account.address));
    });
  });

  describe("Register Procurement", function () {
    it("Harus mengizinkan owner untuk register procurement", async function () {
      const { listProcurement, owner, addr1, publicClient } = await loadFixture(
        deployListProcurementAddressFixture
      );
      const contractAddress = "0x1234567890123456789012345678901234567890";
      const isTender = true;
      const admin = addr1.account.address;

      const hash = await listProcurement.write.registerProcurement(
        [contractAddress, isTender, admin],
        { account: owner.account }
      );
      await publicClient.waitForTransactionReceipt({ hash });

      // Verifikasi event
      const events = await listProcurement.getEvents.ProcurementRegistered();
      expect(events).to.have.lengthOf(1);
      expect(events[0].args.contractAddress).to.equal(
        getAddress(contractAddress)
      );
      expect(events[0].args.isTender).to.equal(isTender);
      expect(events[0].args.admin).to.equal(getAddress(admin));

      // Verifikasi state
      expect(
        await listProcurement.read.isRegistered([contractAddress])
      ).to.equal(true);
      expect(await listProcurement.read.getTotalProcurements()).to.equal(1n);

      const info = await listProcurement.read.getProcurementInfo([
        contractAddress,
      ]);
      expect(info.procurementAddress).to.equal(getAddress(contractAddress));
      expect(info.isTender).to.equal(isTender);
      expect(info.admin).to.equal(getAddress(admin));
      expect(info.registeredAt > 0n).to.be.true;
    });

    it("Tidak boleh register alamat yang sama dua kali", async function () {
      const { listProcurement, owner, addr1 } = await loadFixture(
        deployListProcurementAddressFixture
      );
      const contractAddress = "0x1234567890123456789012345678901234567890";

      await listProcurement.write.registerProcurement(
        [contractAddress, true, addr1.account.address],
        { account: owner.account }
      );

      await expect(
        listProcurement.write.registerProcurement(
          [contractAddress, false, addr1.account.address],
          { account: owner.account }
        )
      ).to.be.rejectedWith("Contract already registered");
    });

    it("Tidak boleh register alamat 0x0", async function () {
      const { listProcurement, owner, addr1 } = await loadFixture(
        deployListProcurementAddressFixture
      );

      await expect(
        listProcurement.write.registerProcurement(
          [
            "0x0000000000000000000000000000000000000000",
            true,
            addr1.account.address,
          ],
          { account: owner.account }
        )
      ).to.be.rejectedWith("Invalid contract address");
    });

    it("Tidak boleh register oleh non-owner", async function () {
      const { listProcurement, addr1 } = await loadFixture(
        deployListProcurementAddressFixture
      );
      const contractAddress = "0x1234567890123456789012345678901234567890";

      await expect(
        listProcurement.write.registerProcurement(
          [contractAddress, true, addr1.account.address],
          { account: addr1.account }
        )
      ).to.be.rejected;
    });
  });

  describe("Unregister Procurement", function () {
    // Fixture dengan beberapa procurement yang sudah diregister
    async function deployWithRegisteredProcurementsFixture() {
      const fixtures = await loadFixture(deployListProcurementAddressFixture);

      // Gunakan alamat wallet sebenarnya
      const addr1Contract = fixtures.addr1.account.address;
      const addr2Contract = fixtures.addr2.account.address;

      await fixtures.listProcurement.write.registerProcurement(
        [addr1Contract, true, fixtures.addr1.account.address],
        { account: fixtures.owner.account }
      );
      await fixtures.listProcurement.write.registerProcurement(
        [addr2Contract, false, fixtures.addr2.account.address],
        { account: fixtures.owner.account }
      );

      return { ...fixtures, addr1Contract, addr2Contract };
    }

    it("Harus mengizinkan owner untuk unregister procurement", async function () {
      const { listProcurement, owner, addr1Contract, publicClient } =
        await loadFixture(deployWithRegisteredProcurementsFixture);

      const hash = await listProcurement.write.unregisterProcurement(
        [addr1Contract],
        {
          account: owner.account,
        }
      );
      await publicClient.waitForTransactionReceipt({ hash });

      // Verifikasi event
      const events = await listProcurement.getEvents.ProcurementUnregistered();
      expect(events).to.have.lengthOf(1);
      expect(events[0].args.contractAddress).to.equal(
        getAddress(addr1Contract)
      );

      // Verifikasi state
      expect(await listProcurement.read.isRegistered([addr1Contract])).to.equal(
        false
      );
      expect(await listProcurement.read.getTotalProcurements()).to.equal(1n);

      // Verifikasi bahwa info sudah dihapus
      await expect(
        listProcurement.read.getProcurementInfo([addr1Contract])
      ).to.be.rejectedWith("Contract not registered");
    });

    it("Harus mempertahankan urutan array dengan teknik swap and pop", async function () {
      const { listProcurement, owner, addr1Contract, addr2Contract } =
        await loadFixture(deployWithRegisteredProcurementsFixture);

      // Sebelum unregister - cek urutan
      let addresses = [];
      const totalBefore = await listProcurement.read.getTotalProcurements();
      for (let i = 0n; i < totalBefore; i++) {
        addresses.push(
          await listProcurement.read.getProcurementAddressAtIndex([i])
        );
      }
      expect(addresses).to.deep.equal([
        getAddress(addr1Contract),
        getAddress(addr2Contract),
      ]);

      // Unregister addr1Contract
      await listProcurement.write.unregisterProcurement([addr1Contract], {
        account: owner.account,
      });

      // Setelah unregister - addr2Contract harus pindah ke posisi pertama
      addresses = [];
      const totalAfter = await listProcurement.read.getTotalProcurements();
      for (let i = 0n; i < totalAfter; i++) {
        addresses.push(
          await listProcurement.read.getProcurementAddressAtIndex([i])
        );
      }
      expect(addresses).to.deep.equal([getAddress(addr2Contract)]);
    });

    it("Tidak boleh unregister alamat yang tidak terdaftar", async function () {
      const { listProcurement, owner } = await loadFixture(
        deployListProcurementAddressFixture
      );
      const contractAddress = "0x1234567890123456789012345678901234567890";

      await expect(
        listProcurement.write.unregisterProcurement([contractAddress], {
          account: owner.account,
        })
      ).to.be.rejectedWith("Contract not registered");
    });

    it("Tidak boleh unregister oleh non-owner", async function () {
      const { listProcurement, addr2, addr1Contract } = await loadFixture(
        deployWithRegisteredProcurementsFixture
      );

      await expect(
        listProcurement.write.unregisterProcurement([addr1Contract], {
          account: addr2.account, // addr2 BUKAN owner
        })
      ).to.be.rejected;
    });
  });

  describe("View Functions", function () {
    async function deployWithRegisteredProcurementsFixture() {
      const fixtures = await loadFixture(deployListProcurementAddressFixture);

      // Gunakan alamat wallet sebenarnya
      const addr1Contract = fixtures.addr1.account.address;
      const addr2Contract = fixtures.addr2.account.address;

      await fixtures.listProcurement.write.registerProcurement(
        [addr1Contract, true, fixtures.addr1.account.address],
        { account: fixtures.owner.account }
      );
      await fixtures.listProcurement.write.registerProcurement(
        [addr2Contract, false, fixtures.addr2.account.address],
        { account: fixtures.owner.account }
      );

      return { ...fixtures, addr1Contract, addr2Contract };
    }

    it("Harus bisa mendapatkan alamat procurement berdasarkan index", async function () {
      const { listProcurement, addr1Contract, addr2Contract } =
        await loadFixture(deployWithRegisteredProcurementsFixture);

      const addressAtIndex0 =
        await listProcurement.read.getProcurementAddressAtIndex([0n]);
      const addressAtIndex1 =
        await listProcurement.read.getProcurementAddressAtIndex([1n]);

      expect(addressAtIndex0).to.equal(getAddress(addr1Contract));
      expect(addressAtIndex1).to.equal(getAddress(addr2Contract));
    });

    it("Harus reject jika index out of bounds", async function () {
      const { listProcurement } = await loadFixture(
        deployWithRegisteredProcurementsFixture
      );

      await expect(
        listProcurement.read.getProcurementAddressAtIndex([5n])
      ).to.be.rejectedWith("Index out of bounds");
    });

    it("Harus bisa mendapatkan info procurement", async function () {
      const { listProcurement, addr1, addr2, addr1Contract, addr2Contract } =
        await loadFixture(deployWithRegisteredProcurementsFixture);

      // === PERBAIKAN === Ambil dari kontrak, bukan string dummy
      const info1 = await listProcurement.read.getProcurementInfo([
        addr1Contract,
      ]);
      const info2 = await listProcurement.read.getProcurementInfo([
        addr2Contract,
      ]);

      expect(info1.procurementAddress).to.equal(getAddress(addr1Contract));
      expect(info1.isTender).to.equal(true);
      expect(info1.admin).to.equal(getAddress(addr1.account.address));

      expect(info2.procurementAddress).to.equal(getAddress(addr2Contract));
      expect(info2.isTender).to.equal(false);
      expect(info2.admin).to.equal(getAddress(addr2.account.address));
    });

    it("Harus reject jika mencoba mendapatkan info procurement yang tidak terdaftar", async function () {
      const { listProcurement } = await loadFixture(
        deployListProcurementAddressFixture
      );
      const contractAddress = "0x1234567890123456789012345678901234567890";

      await expect(
        listProcurement.read.getProcurementInfo([contractAddress])
      ).to.be.rejectedWith("Contract not registered");
    });
  });
});
