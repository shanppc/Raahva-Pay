import { prisma } from "../../config/database.js";
import { Prisma } from "@prisma/client";
import { env } from "../../config/env.js";
import { keccak256, toUtf8Bytes } from "ethers";

class AppError extends Error {
  constructor(message, code, options) {
    super(message, options);
    this.name = this.constructor.name;
    this.code = code;
  }
}

export async function getOnRampVerificationData(userId, quoteId) {
  const onRampData = await prisma.rampRequest.findFirst({
    where: {
      onChainQuoteId: new Prisma.Decimal(quoteId),
      chainId: BigInt(env.ARC_CHAIN_ID),
      contractAddress: env.RAAHVA_PAY_ADDRESS.toLowerCase(),
      userId,
      rampType: "ON_RAMP",
    },
    select: {
      id: true,
      userId: true,
      onChainQuoteId: true,
      chainId: true,
      contractAddress: true,
      rampType: true,
      status: true,
      pkrAmount: true,

      proof: {
        select: {
          id: true,
          source: true,
          rampType: true,
          bankTxIdHash: true,
          status: true,
        },
      },

      user: {
        select: {
          linkedBankAccount: {
            select: {
              accountNumber: true,
              isActive: true,
            },
          },
        },
      },
    },
  });
  return onRampData;
}

export function validateOnRampVerificationData(data) {
  if (!data) {
    throw new AppError("Quote does not exist", 404);
  }

  // Quote validation
  if (data.rampType !== "ON_RAMP") {
    throw new AppError("This is not an OnRamp quote", 400);
  }

  if (data.status !== "PROOF_SUBMITTED") {
    throw new AppError("Quote is not ready for payment verification", 409);
  }

  // Payment proof validation
  if (!data.proof) {
    throw new AppError("Payment proof does not exist", 400);
  }

  if (data.proof.source !== "CUSTOMER") {
    throw new AppError("Invalid payment proof source", 400);
  }

  if (data.proof.rampType !== "ON_RAMP") {
    throw new AppError("Invalid payment proof ramp type", 400);
  }

  if (data.proof.status !== "PENDING") {
    throw new AppError("Payment proof is not pending verification", 409);
  }

  // Linked bank account validation
  const linkedAccount = data.user?.linkedBankAccount;

  if (!linkedAccount) {
    throw new AppError("No ZBL bank account linked", 400);
  }

  if (!linkedAccount.isActive) {
    throw new AppError("Linked ZBL bank account is inactive", 400);
  }

  return data;
}

export function validateOnRampReference(reference, expectedHash) {
  if (
    typeof reference !== "string" ||
    reference.trim() === "" ||
    reference !== reference.trim()
  ) {
    throw new AppError("Missing or invalid reference", 400);
  }

  if (!/^0x[0-9a-fA-F]{64}$/.test(expectedHash)) {
    throw new AppError("Invalid stored reference hash", 500);
  }

  const providedReferenceHash = keccak256(toUtf8Bytes(reference));

  if (providedReferenceHash.toLowerCase() !== expectedHash.toLowerCase()) {
    throw new AppError("Bank reference does not match submitted proof", 400);
  }

  return providedReferenceHash;
}

export function validateZblOnRampTransaction(transaction, data, reference) {
  if (!transaction) {
    throw new AppError("Bank transaction not found", 404);
  }

  if (transaction.reference !== reference) {
    throw new AppError("Bank transaction reference mismatch", 400);
  }

  if (transaction.type !== "TRANSFER") {
    throw new AppError("Invalid bank transaction type", 400);
  }

  if (transaction.status !== "COMPLETED") {
    throw new AppError("Bank transaction is not completed", 409);
  }

  if (!new Prisma.Decimal(transaction.amount).equals(data.pkrAmount)) {
    throw new AppError("Bank transaction amount mismatch", 400);
  }

  if (
    transaction.sourceAccountNumber !==
    data.user.linkedBankAccount.accountNumber
  ) {
    throw new AppError("Bank transaction source account mismatch", 400);
  }

  if (transaction.destinationAccountNumber !== env.RAAHVA_PAY_ACCOUNT) {
    throw new AppError("Bank transaction destination account mismatch", 400);
  }

  return transaction;
}

const data = await getOnRampVerificationData("cmxcrjwc60000xsvb1gcd36xd", "12");

/*
const result = await validateOnRampVerificationData(data);
console.log(result);


console.log(keccak256(toUtf8Bytes("Test-ZBL-tx-1")));

const ref = validateOnRampReference("Test-ZBL-tx-1", data.proof.bankTxIdHash);

console.log(ref);
 */

import { verifyTx } from "./tx.service.js";

const reference = "ZBL-TRF-095FC45D-B03";
const result = await verifyTx(reference);
const transaction = result.tx;

console.log({
  destination: JSON.stringify(transaction.destinationAccountNumber),
  configured: JSON.stringify(env.RAAHVA_PAY_ACCOUNT),
  destinationType: typeof transaction.destinationAccountNumber,
  configuredType: typeof env.RAAHVA_PAY_ACCOUNT,
  equal: transaction.destinationAccountNumber === env.RAAHVA_PAY_ACCOUNT,
  destinationLength: transaction.destinationAccountNumber.length,
  configuredLength: env.RAAHVA_PAY_ACCOUNT.length,
});

const tx = validateZblOnRampTransaction(transaction, data, reference);

console.log(tx);
