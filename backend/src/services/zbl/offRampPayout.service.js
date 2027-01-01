import { prisma } from "../../config/database.js";
import { Prisma } from "@prisma/client";
import { env } from "../../config/env.js";
import { verifyTx, offRampPayout } from "./tx.service.js";
import AppError from "../../errors/app.error.js";

async function findExistingPayout(reference) {
  try {
    const result = await verifyTx(reference);
    return result.tx;
  } catch (error) {
    // ZBL explicitly confirms no transaction exists
    if (error.code === "ZBL_HTTP_ERROR" && error.status === 404) {
      return null;
    }

    // Timeout, network error, 500, etc.
    // We cannot safely assume the transaction is absent.
    throw error;
  }
}

export async function getOffRampData(userId, quoteId) {
  return await prisma.rampRequest.findFirst({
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
      chainId: true,
      contractAddress: true,
      rampType: true,
      status: true,
      pkrAmount: true,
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
}

export function validateOffRampData(data) {
  if (!data) {
    throw new AppError("Quote does not exist", 404);
  }

  if (data.rampType !== "OFF_RAMP") {
    throw new AppError("This is not an Off-Ramp quote", 400);
  }

  if (data.status !== "FUNDED") {
    throw new AppError("Quote is not funded yet", 409);
  }

  if (!data.pkrAmount || data.pkrAmount.lte(0)) {
    throw new AppError("Invalid PKR payout amount", 400);
  }

  const linkedAccount = data.user?.linkedBankAccount;

  if (!linkedAccount) {
    throw new AppError("No ZBL bank account linked", 400);
  }

  if (!linkedAccount.isActive) {
    throw new AppError("Linked ZBL bank account is inactive", 400);
  }

  return data;
}

export function validateZblOffRampTransaction(transaction, data, reference) {
  if (!transaction) {
    throw new AppError("Bank transaction not found", 404);
  }

  if (transaction.reference !== reference) {
    throw new AppError("Bank transaction reference mismatch", 400);
  }

  if (transaction.type !== "PAYOUT") {
    throw new AppError("Invalid bank transaction type", 400);
  }

  if (transaction.status !== "COMPLETED") {
    throw new AppError("Bank transaction is not completed", 409);
  }

  if (!new Prisma.Decimal(transaction.amount).equals(data.pkrAmount)) {
    throw new AppError("Bank transaction amount mismatch", 400);
  }

  if (
    transaction.destinationAccountNumber !==
    data.user.linkedBankAccount.accountNumber
  ) {
    throw new AppError("Bank transaction destination account mismatch", 400);
  }

  if (transaction.sourceAccountNumber !== env.RAAHVA_PAY_ACCOUNT) {
    throw new AppError("Bank transaction source account mismatch", 400);
  }

  return transaction;
}

export async function initiateOffRampPayout(userId, quoteId) {
  // 1. Fetch and validate quote and linked account
  const data = await getOffRampData(userId, quoteId);
  validateOffRampData(data);

  // 2. Generate stable identifiers for this quote.
  // Every retry of this quote uses the same identifiers.
  const idempotencyKey = `OFFRAMP:${data.chainId}:${data.contractAddress}:${data.onChainQuoteId}`;

  const reference = `RAAHVA-OFFRAMP-${data.chainId}-${data.onChainQuoteId}`;

  const linkedAccount = data.user.linkedBankAccount;

  // 3. Create or reuse the BankOperation
  const operation = await prisma.bankOperation.upsert({
    where: { idempotencyKey },
    create: {
      rampRequestId: data.id,
      type: "PAYOUT",
      status: "INITIATED",
      idempotencyKey,
      zblReference: reference,
      amountPkr: data.pkrAmount,
      destinationAccountNumber: linkedAccount.accountNumber,
    },
    update: {},
  });

  // Protect against an existing operation with unexpected data
  if (
    operation.rampRequestId !== data.id ||
    operation.type !== "PAYOUT" ||
    operation.zblReference !== reference ||
    !operation.amountPkr.equals(data.pkrAmount)
  ) {
    throw new AppError(
      "Existing bank operation does not match this quote",
      409,
    );
  }

  // Already completed: don't create another payout
  if (operation.status === "SUCCEEDED") {
    return {
      quoteId: data.onChainQuoteId.toString(),
      bankOperationId: operation.id,
      status: "SUCCEEDED",
      verified: true,
    };
  }

  if (operation.status === "FAILED") {
    throw new AppError(
      "This payout operation has failed and requires investigation",
      409,
    );
  }

  // 4. If operation is already PROCESSING, reconcile first
  if (operation.status === "PROCESSING") {
    const existingTransaction = await findExistingPayout(reference);

    if (existingTransaction) {
      validateZblOffRampTransaction(existingTransaction, data, reference);

      const updated = await prisma.bankOperation.updateMany({
        where: {
          id: operation.id,
          status: "PROCESSING",
        },
        data: {
          status: "SUCCEEDED",
        },
      });

      if (updated.count !== 1) {
        const currentOperation = await prisma.bankOperation.findUnique({
          where: { id: operation.id },
          select: { status: true },
        });

        if (currentOperation?.status !== "SUCCEEDED") {
          throw new AppError("Bank operation status could not be updated", 409);
        }
      }

      return {
        quoteId: data.onChainQuoteId.toString(),
        bankOperationId: operation.id,
        reference,
        status: "SUCCEEDED",
        verified: true,
      };
    }
    throw new AppError(
      "Payout outcome is not yet confirmed. Reconciliation is pending.",
      409,
    );
  }

  // 5. Mark PROCESSING before contacting ZBL
  await prisma.bankOperation.update({
    where: { id: operation.id },
    data: { status: "PROCESSING" },
  });

  await offRampPayout(
    linkedAccount.accountNumber,
    data.pkrAmount.toString(),
    reference,
  );

  // 7. Verify the new payout
  const transaction = await findExistingPayout(reference);

  if (!transaction) {
    throw new AppError(
      "ZBL payout transaction not found after payout request",
      409,
    );
  }
  validateZblOffRampTransaction(transaction, data, reference);

  // 7. Mark BankOperation as SUCCEEDED
  const updated = await prisma.bankOperation.updateMany({
    where: {
      id: operation.id,
      status: "PROCESSING",
    },
    data: {
      status: "SUCCEEDED",
    },
  });

  // Handle another concurrent request completing the same operation
  if (updated.count !== 1) {
    const currentOperation = await prisma.bankOperation.findUnique({
      where: { id: operation.id },
      select: { status: true },
    });

    if (currentOperation?.status !== "SUCCEEDED") {
      throw new AppError("Bank operation status could not be updated", 409);
    }
  }

  return {
    quoteId: data.onChainQuoteId.toString(),
    bankOperationId: operation.id,
    reference,
    status: "SUCCEEDED",
    verified: true,
  };
}
