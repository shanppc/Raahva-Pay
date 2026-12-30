import { Wallet, getAddress } from "ethers";
import { env } from "../../config/env.js";
import {
  getOnRampSettlementData,
  validateOnRampSettlementData,
} from "./getAndValidateOnRampSettlementData.service.js";

const domain = {
  name: "Raahva Pay",
  version: "1",
  chainId: Number(env.ARC_CHAIN_ID),
  verifyingContract: getAddress(env.RAAHVA_PAY_ADDRESS),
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

export async function createOnRampAuthorization(userId, quoteId) {
  const data = await getOnRampSettlementData(userId, quoteId);

  validateOnRampSettlementData(data);

  // convert miliseconds to unix seconds  //
  const deadline = Math.floor(
    new Date(data.settlementDeadline).getTime() / 1000,
  );

  const message = {
    quoteId: data.onChainQuoteId.toString(),
    user: getAddress(data.user.walletAddress),
    pkrAmount: data.pkrAmount.toString(),
    bankTxIdHash: data.proof.bankTxIdHash,
    deadline: deadline.toString(),
  };

  const operatorWallet = new Wallet(env.OPERATOR_PRIVATE_KEY);

  const signature = await operatorWallet.signTypedData(domain, types, message);

  return {
    quoteId: message.quoteId,
    user: message.user,
    deadline: message.deadline,
    signature,
  };
}

const signature = await createOnRampAuthorization(
  "cmxcrjwc60000xsvb1gcd36xd",
  "4",
);

console.log(signature);
