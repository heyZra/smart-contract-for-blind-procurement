import type { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox-viem";
import "dotenv/config";

const privateKey = process.env.PRIVATE_KEY;
if (!privateKey) {
  throw new Error("Please set your PRIVATE_KEY in a .env file");
}

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.28",
    settings: {
      optimizer: {
        enabled: true, // ✅ Aktifkan optimizer
        runs: 1000, // ✅ Jumlah runs
      },
    },
  },
  networks: {
    "optimism-sepolia": {
      url: process.env.RPC_OPTIMISM,
      accounts: [privateKey],
    },
    // Tambahkan jaringan hardhat untuk test lokal
    hardhat: {},
  },
  etherscan: {
    apiKey: process.env.API_ETHERSCAN,
  },
};

export default config;
