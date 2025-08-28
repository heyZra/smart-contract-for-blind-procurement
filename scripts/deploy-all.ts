// scripts/deploy-all.ts
import { viem } from "hardhat";
import { getAddress } from "viem";

async function main() {
  console.log("Starting deployment...");

  // Get the deployer account
  const [deployer] = await viem.getWalletClients();
  console.log(
    `Deploying contracts with the account: ${deployer.account.address}`
  );

  // 1. Deploy AdminNFT contract
  const maxAdminSupply = 100n; // Example max supply
  const adminNFT = await viem.deployContract("AdminNFT", [maxAdminSupply]);
  console.log(`AdminNFT deployed to: ${getAddress(adminNFT.address)}`);

  // 2. Deploy UserNFT contract, providing the AdminNFT address
  const maxUserSupply = 1000n; // Example max supply
  const userNFT = await viem.deployContract("UserNFT", [
    maxUserSupply,
    adminNFT.address,
  ]);
  console.log(`UserNFT deployed to: ${getAddress(userNFT.address)}`);

  // 3. Deploy CIDProfileManager, providing the AdminNFT address
  const cidProfileManager = await viem.deployContract("CIDProfileManager", [
    adminNFT.address,
  ]);
  console.log(
    `CIDProfileManager deployed to: ${getAddress(cidProfileManager.address)}`
  );

  // 5. Deploy ProcurementFactory, providing all dependency addresses
  const procurementFactory = await viem.deployContract("ProcurementFactory", [
    adminNFT.address,
    userNFT.address,
  ]);
  console.log(
    `ProcurementFactory deployed to: ${getAddress(procurementFactory.address)}`
  );

  console.log("\n--- Deployment Summary ---");
  console.log(`AdminNFT: ${getAddress(adminNFT.address)}`);
  console.log(`UserNFT: ${getAddress(userNFT.address)}`);
  console.log(`CIDProfileManager: ${getAddress(cidProfileManager.address)}`);
  console.log(`ProcurementFactory: ${getAddress(procurementFactory.address)}`);
  console.log("--------------------------");
  console.log("Deployment complete! ✅");
}

// We recommend this pattern to be able to use async/await everywhere
// and properly handle errors.
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
