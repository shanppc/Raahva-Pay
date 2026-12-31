import { prisma } from "../../config/database.js";
import { Prisma } from "@prisma/client";
import { env } from "../../config/env.js";
import AppError from "../../errors/app.error.js";

export async function getOffRampSettlementData(userId, quoteId) {
  const offRampData = await prisma.rampRequest.findFirst({
    where: {
      onChainQuoteId: new Prisma.Decimal(quoteId),
      chainId: BigInt(env.ARC_CHAIN_ID),
      contractAddress: env.RAAHVA_PAY_ADDRESS.toLowerCase(),
      userId,
      rampType: "OFF_RAMP",
    },
    select: {
      id: true,
      userId: true,
      onChainQuoteId: true,
      rampType: true,
      status: true,
      pkrAmount: true,
      usdcAmount: true,
      fee: true,
      settlementDeadline: true,
      chainId: true,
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
      bankOperations: {
        where: {
          type: "PAYOUT",
        },
        select: {
          id: true,
          rampRequestId: true,
          type: true,
          status: true,
          zblReference: true,
          amountPkr: true,
        },
      },
      user: {
        select: {
          walletAddress: true,
        },
      },
    },
  });

  return offRampData;
}

export function validateOffRampSettlementData(data) {
  if (!data) {
    throw new AppError("Quote does not exist", 404);
  }

  if (data.rampType !== "OFF_RAMP") {
    throw new AppError("Invalid ramp type", 409);
  }

  if (data.status !== "FUNDED") {
    throw new AppError("Quote is not funded yet", 409);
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

  if (!Array.isArray(data.bankOperations) || data.bankOperations.length !== 1) {
    throw new AppError("Valid payout operation not found", 409);
  }

  const payout = data.bankOperations[0];

  if (payout.rampRequestId !== data.id) {
    throw new AppError("Payout does not match quote", 409);
  }

  if (payout.type !== "PAYOUT") {
    throw new AppError("Invalid bank operation type", 409);
  }

  if (payout.status !== "SUCCEEDED") {
    throw new AppError("Bank payout has not succeeded", 409);
  }

  if (!payout.zblReference) {
    throw new AppError("Payout reference is missing", 409);
  }

  const expectedReference = `RAAHVA-OFFRAMP-${data.chainId}-${data.onChainQuoteId}`;

  if (payout.zblReference !== expectedReference) {
    throw new AppError("Invalid payout reference", 409);
  }

  if (!payout.amountPkr || !payout.amountPkr.equals(data.pkrAmount)) {
    throw new AppError("Payout amount does not match quote", 409);
  }

  return data;
}
