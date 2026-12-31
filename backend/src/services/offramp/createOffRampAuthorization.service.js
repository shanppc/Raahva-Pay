import { Wallet, getAddress, keccak256, toUtf8Bytes } from "ethers";
import { env } from "../../config/env.js";
import {
  getOffRampSettlementData,
  validateOffRampSettlementData,
} from "./getAndValidateOffRampsettlementData.service.js";

const domain = {
  name: "Raahva Pay",
  version: "1",
  chainId: Number(env.ARC_CHAIN_ID),
  verifyingContract: getAddress(env.RAAHVA_PAY_ADDRESS),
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

export async function createOffRampAuthorization(userId, quoteId) {
  const data = await getOffRampSettlementData(userId, quoteId);

  validateOffRampSettlementData(data);

  // convert miliseconds to unix seconds  //
  const deadline = Math.floor(
    new Date(data.settlementDeadline).getTime() / 1000,
  );

  const bankReference = data.bankOperations?.[0]?.zblReference?.trim();
  if (!bankReference) {
    throw new Error(
      `Missing bank reference for userId=${userId}, quoteId=${quoteId}`,
    );
  }

  const bankTxIdHash = keccak256(toUtf8Bytes(bankReference));

  const message = {
    quoteId: data.onChainQuoteId.toString(),
    user: getAddress(data.user.walletAddress),
    pkrAmount: data.pkrAmount.toString(),
    bankTxIdHash: bankTxIdHash,
    deadline: deadline.toString(),
  };

  const operatorWallet = new Wallet(env.OPERATOR_PRIVATE_KEY);

  const signature = await operatorWallet.signTypedData(domain, types, message);

  return {
    quoteId: message.quoteId,
    user: message.user,
    deadline: message.deadline,
    bankTxIdHash: bankTxIdHash,
    signature,
  };
}
