import hre from "hardhat";
import "dotenv/config"
const networkName = hre.globalOptions?.network ?? "Arc_Testnet";
const { ethers } = await hre.network.connect(networkName);

const ramp = await ethers.getContractAt("RaahvaPay", process.env.RAMP_ADDRESS);
const operator = new ethers.Wallet(process.env.OPERATOR_PK, ethers.provider);

const code = await ethers.provider.getCode(process.env.RAMP_ADDRESS);
console.log("code length:", code.length, "chainId:", (await ethers.provider.getNetwork()).chainId);
if (code === "0x") throw new Error("No contract at RAMP_ADDRESS on this network");

const quoteId = "13"; //Quoteid here//
const quote = await ramp.quotes(quoteId);
const onChainProofHash = await ramp.onRampBankProofs(quoteId);
const onChainOperator = await ramp.operator();

const txId = "Test-ZBL-tx-1"; // tx id here ///
const bankTxIdHash = ethers.keccak256(ethers.toUtf8Bytes(txId));

const domain = {
  name: "Raahva Pay",
  version: "1",
  chainId: Number((await ethers.provider.getNetwork()).chainId),
  verifyingContract: await ramp.getAddress(),
};

const types = {
  OnRampPaymentVerification: [
    { name: "quoteId", type: "uint256" },
    { name: "user", type: "address" },
    { name: "pkrAmount", type: "uint256" },
    { name: "bankTxIdHash", type: "bytes32" },
    { name: "deadline", type: "uint256" },
  ],
};

const value = {
  quoteId,
  user: quote.user,
  pkrAmount: quote.pkrAmount,
  bankTxIdHash: onChainProofHash, // use exact on-chain stored hash
  deadline: quote.settlementDeadline,
};

const signature = await operator.signTypedData(domain, types, value);
const recovered = ethers.verifyTypedData(domain, types, value, signature);

console.log({
  domain,
  quoteUser: quote.user,
  quotePkrAmount: quote.pkrAmount.toString(),
  deadline: quote.settlementDeadline.toString(),
  scriptTxHash: bankTxIdHash,
  onChainProofHash,
  hashesMatch: bankTxIdHash === onChainProofHash,
  walletOperator: operator.address,
  onChainOperator,
  recovered,
  matchesOnChainOperator: recovered.toLowerCase() === onChainOperator.toLowerCase(),
  signature,
});