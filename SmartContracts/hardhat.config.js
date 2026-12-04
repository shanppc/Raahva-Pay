import { defineConfig, configVariable } from "hardhat/config";

import hardhatKeystore from "@nomicfoundation/hardhat-keystore";
import hardhatEthers from "@nomicfoundation/hardhat-ethers";
import hardhatTypechain from "@nomicfoundation/hardhat-typechain";
import hardhatMocha from "@nomicfoundation/hardhat-mocha";
import hardhatEthersChaiMatchers from "@nomicfoundation/hardhat-ethers-chai-matchers";
import hardhatNetworkHelpers from "@nomicfoundation/hardhat-network-helpers";
import hardhatVerify from "@nomicfoundation/hardhat-verify";

export default defineConfig({
  plugins: [
    hardhatKeystore,
    hardhatEthers,
    hardhatTypechain,
    hardhatMocha,
    hardhatEthersChaiMatchers,
    hardhatNetworkHelpers,
    hardhatVerify,
  ],

  solidity: "0.8.30",

  networks: {
    Arc_Testnet: {
      type: "http",
      chainType: "l1",
      url: "https://rpc.testnet.arc.io" || "https://5042002.rpc.thirdweb.com",
      accounts: [configVariable("PRIVATE_KEY")],
    },
  },

  chainDescriptors: {
    5042002: {
      name: "Arc_Testnet",
      blockExplorers: {
        blockscout: {
          name: "ArcScan",
          url: "https://explorer.testnet.arc.io/",
          apiUrl: "https://explorer.testnet.arc.io/api/",
        },
      },
    },
  },
});
