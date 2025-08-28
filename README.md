# Smart Contract for Blind Procurement

This project contains smart contracts for a blind procurement system built with Hardhat. The contracts are designed to facilitate decentralized and transparent procurement processes.

## 🚀 Quick Start

### Prerequisites

- **Node.js** (v18 or later)
- A package manager (**npm**, **yarn**, or **pnpm**)
- MetaMask wallet or others
- Optimism Sepolia testnet ETH from faucet

### Installation

#### 1. Clone the repository:

```bash
git clone <your-repo-url>
cd smart-contract-for-blind-procurement
```

#### 2. Install dependencies:

```bash
npm install
# or
yarn install
```

#### 3. Set up environment variables:

```bash
cp example.env .env
```

### Configuration

#### 1. Get Etherscan API Key:

- Go to [Etherscan](https://etherscan.io/)
- Create an account and navigate to API Keys section
- Generate a new API key
- Add it to your `.env` file:

```bash
API_ETHERSCAN=your_etherscan_api_key_here
```

#### 2. Set Up Private Key:

- Export your wallet's private key from MetaMask
- Important: Never share this private key or commit it to version control
- Add it to your .env file:

```bash
PRIVATE_KEY=your_wallet_private_key_here
```

#### 3. Configure Optimism RPC:

- Get an Optimism RPC URL from providers like:
- - [Public RPC](https://chainlist.org/chain/11155420)
- - [Alchemy](https://www.alchemy.com/) or other provider private RPC
- Add it to your .env file:

```bash
RPC_OPTIMISM=https://xxxxx
```

### Compile Contracts

```bash
npx hardhat compile
```

### Deploy Contracts

```bash
npx hardhat run scripts/deploy-all.ts --network optimism-sepolia
```

### Verify Contracts on Etherscan

After deployment, verify your contracts:

```bash
npx hardhat verify --network optimism-sepolia <DEPLOYED_CONTRACT_ADDRESS> <CONSTRUCTOR_ARGUMENTS>
```

## 📚 Additional Resources

- [Hardhat Documentation](https://hardhat.org/docs)
- [Optimism Documentation](https://community.optimism.io/)
- [Etherscan API Documentation](https://docs.etherscan.io/)
