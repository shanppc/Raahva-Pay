import { Wallet, verifyTypedData, getAddress } from "ethers";

import { env } from "../config/env.js";
import {
  getOnRampSettlementData,
  validateOnRampSettlementData,
} from "../services/onramp/getAndValidateOnRampSettlementData.service.js";

import { createOnRampAuthorization } from "../services/onramp/createOnRampAuthorization.service.js";

async function main() {
  const userId = "cmxcrjwc60000xsvb1gcd36xd";
  const quoteId = "4";

  const data = await getOnRampSettlementData(userId, quoteId);
  validateOnRampSettlementData(data);

  const authorization = await createOnRampAuthorization(userId, quoteId);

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

  const message = {
    quoteId: data.onChainQuoteId.toString(),
    user: getAddress(data.user.walletAddress),
    pkrAmount: data.pkrAmount.toString(),
    bankTxIdHash: data.proof.bankTxIdHash,
    deadline: Math.floor(
      new Date(data.settlementDeadline).getTime() / 1000,
    ).toString(),
  };

  const recoveredSigner = verifyTypedData(
    domain,
    types,
    message,
    authorization.signature,
  );

  const operatorWallet = new Wallet(env.OPERATOR_PRIVATE_KEY);
  /*
  console.log("Expected operator:", getAddress(operatorWallet.address));
  console.log("Recovered signer:", getAddress(recoveredSigner)); */

  // Testing Tampered data //

  // Tamper with the signed message
  const tamperedMessage = {
    ...message,
    pkrAmount: (BigInt(message.pkrAmount) + 1n).toString(),
  };

  const tamperedSigner = verifyTypedData(
    domain,
    types,
    tamperedMessage,
    authorization.signature,
  );

  console.log("Expected operator:", getAddress(operatorWallet.address));
  console.log("Tampered signer:", getAddress(tamperedSigner));

  if (getAddress(tamperedSigner) === getAddress(operatorWallet.address)) {
    throw new Error("Security failure: tampered data was accepted");
  }

  console.log("Tampering detected: signature does not authorize modified data");

  if (getAddress(recoveredSigner) !== getAddress(operatorWallet.address)) {
    throw new Error("EIP-712 signature verification failed");
  }

  console.log("EIP-712 signature verified successfully");
}

main().catch(console.error);
