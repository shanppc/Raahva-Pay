import { prisma } from "../../config/database.js";
import { Prisma } from "@prisma/client";
import { env } from "../../config/env.js";
import AppError from "../../errors/app.error.js";

export async function getOnRampSettlementData(userId, quoteId) {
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
      rampType: true,
      status: true,
      pkrAmount: true,
      usdcAmount: true,
      fee: true,
      settlementDeadline: true,

      proof: {
        select: {
          id: true,
          rampRequestId: true,
          source: true,
          rampType: true,
          bankTxIdHash: true,
          status: true,
          verifiedAt: true,
        },
      },
      user: {
        select: {
          walletAddress: true,
        },
      },
    },
  });

  if (!onRampData) {
    throw new AppError("Quote does not exist", 404);
  }

  return onRampData;
}

export function validateOnRampSettlementData(data) {
  if (!data) {
    throw new AppError("Quote does not exist", 404);
  }

  if (data.rampType !== "ON_RAMP") {
    throw new AppError("Invalid ramp type", 409);
  }

  if (data.status !== "PROOF_SUBMITTED") {
    throw new AppError("Quote is not ready for settlement", 409);
  }

  if (!data.proof) {
    throw new AppError("Payment proof does not exist", 409);
  }

  const proof = data.proof;

  if (proof.rampRequestId !== data.id) {
    throw new AppError("Payment proof does not match quote", 409);
  }

  if (proof.source !== "CUSTOMER") {
    throw new AppError("Invalid payment proof source", 409);
  }

  if (proof.rampType !== "ON_RAMP") {
    throw new AppError("Invalid payment proof ramp type", 409);
  }

  if (proof.status !== "VERIFIED") {
    throw new AppError("Bank payment has not been verified", 409);
  }

  if (!proof.verifiedAt) {
    throw new AppError("Payment verification timestamp is missing", 409);
  }

  if (
    typeof proof.bankTxIdHash !== "string" ||
    !/^0x[0-9a-fA-F]{64}$/.test(proof.bankTxIdHash)
  ) {
    throw new AppError("Invalid bank transaction hash", 409);
  }

  if (!data.settlementDeadline) {
    throw new AppError("Settlement deadline is missing", 409);
  }

  const deadline = new Date(data.settlementDeadline).getTime();

  if (!Number.isFinite(deadline)) {
    throw new AppError("Invalid settlement deadline", 409);
  }

  if (Date.now() >= deadline) {
    throw new AppError("Settlement deadline has expired", 409);
  }

  return data;
}
