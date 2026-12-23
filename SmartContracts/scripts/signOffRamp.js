import hre from "hardhat";
import "dotenv/config";

const networkName = hre.globalOptions?.network ?? "Arc_Testnet";
const { ethers } = await hre.network.connect(networkName);

const ramp = await ethers.getContractAt("RaahvaPay", process.env.RAMP_ADDRESS);
const operator = new ethers.Wallet(process.env.OPERATOR_PK, ethers.provider);

const code = await ethers.provider.getCode(process.env.RAMP_ADDRESS);
console.log(
  "code length:",
  code.length,
  "chainId:",
  (await ethers.provider.getNetwork()).chainId
);
if (code === "0x") throw new Error("No contract at RAMP_ADDRESS on this network");

const quoteId = BigInt(process.env.QUOTE_ID || "14"); // Quote ID here
const quote = await ramp.quotes(quoteId);
const onChainOperator = await ramp.operator();

// Off-ramp bank payout reference (computed off-chain and passed into settleOffRampQuote)
const txId = process.env.BANK_TX_ID || "Test-ZBL-OffRamp-tx-2";
const bankTxIdHash = ethers.keccak256(ethers.toUtf8Bytes(txId));

const usedOnChain = await ramp.usedOffRampBankTxIds(bankTxIdHash);

const domain = {
  name: "Raahva Pay",
  version: "1",
  chainId: Number((await ethers.provider.getNetwork()).chainId),
  verifyingContract: await ramp.getAddress(),
};

const types = {
  OffRampPaymentVerification: [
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
  bankTxIdHash,
  deadline: quote.settlementDeadline,
};

const signature = await operator.signTypedData(domain, types, value);
const recovered = ethers.verifyTypedData(domain, types, value, signature);

console.log({
  domain,
  quoteId: quoteId.toString(),
  quoteUser: quote.user,
  quotePkrAmount: quote.pkrAmount.toString(),
  deadline: quote.settlementDeadline.toString(),
  bankTxIdHash,
  usedOffRampBankTxIds: usedOnChain,
  walletOperator: operator.address,
  onChainOperator,
  recovered,
  matchesOnChainOperator:
    recovered.toLowerCase() === onChainOperator.toLowerCase(),
  signature,
});