import { Wallet } from "ethers";
import { env } from "../../config/env.js";
import { raahvaPayContract } from "../../config/contracts.js";
import { provider } from "../../config/blockchain.js";

export async function settleOffRampQuote(authorization) {
  const { quoteId, bankTxIdHash, signature } = authorization;

  const operatorWallet = new Wallet(env.OPERATOR_PRIVATE_KEY, provider);

  const contract = raahvaPayContract.connect(operatorWallet);

  const tx = await contract.settleOffRampQuote(
    quoteId,
    bankTxIdHash,
    signature,
  );

  const receipt = await tx.wait();

  if (!receipt || receipt.status !== 1) {
    throw new Error("Off-Ramp settlement transaction failed");
  }

  return {
    quoteId,
    transactionHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    status: "CONFIRMED",
  };
}
