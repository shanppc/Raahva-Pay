import hre, { network } from "hardhat";
import { verifyContract } from "@nomicfoundation/hardhat-verify/verify";

async function main() {
  // Connect to the network passed via --network (e.g., Arc_Testnet)
  const { ethers, networkName } = await network.connect(
    hre.globalOptions.network,
  );
  console.log(`Deploying to ${networkName}...`);

  const contractName = "RaahvaPay";
  const constructorArgs = [
    "0x8bff5ECDD74c3ce56e8dab09fAfFcd1afB3BDf9f",
    "0xCc6688D00042b33d1782dd31AAc6C505A4F9269f",
  ];

  const contract = await ethers.deployContract(contractName, constructorArgs);
  const deployTx = contract.deploymentTransaction();

  console.log("Waiting for deployment confirmations...");
  // Wait 2 blocks so ArcScan indexes the bytecode before verifying
  await deployTx?.wait(2);

  const contractAddress = await contract.getAddress();
  console.log(`${contractName} deployed to: ${contractAddress}`);

  // Verify on ArcScan (Blockscout) within the same script
  if (
    networkName !== "default" &&
    networkName !== "hardhat" &&
    networkName !== "localhost"
  ) {
    console.log("Verifying contract on ArcScan...");
    await verifyContract(
      {
        address: contractAddress,
        constructorArgs,
        provider: "blockscout",
      },
      hre,
    );
    console.log("Contract verified successfully!");
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
