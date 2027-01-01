import { prisma } from "../../config/database.js";
import { Prisma } from "@prisma/client";
import { verifyTx } from "./tx.service.js";
import { env } from "../../config/env.js";

const BASE_RETRY_DELAY = 30_000;
const MAX_RETRY_DELAY = 15 * 60 * 1000;
const BATCH_SIZE = 25;

function getRetryTime(attempts) {
  const delay = Math.min(
    BASE_RETRY_DELAY * 2 ** Math.max(attempts - 1, 0),
    MAX_RETRY_DELAY,
  );

  return new Date(Date.now() + delay);
}

function validatePayoutTransaction(transaction, operation) {
  if (!transaction) {
    throw new Error("ZBL payout transaction not found");
  }

  if (transaction.reference !== operation.zblReference) {
    throw new Error("ZBL transaction reference mismatch");
  }

  if (transaction.type !== "PAYOUT") {
    throw new Error("ZBL transaction type mismatch");
  }

  if (transaction.status !== "COMPLETED") {
    throw new Error("ZBL payout is not completed");
  }

  if (!new Prisma.Decimal(transaction.amount).equals(operation.amountPkr)) {
    throw new Error("ZBL payout amount mismatch");
  }

  if (
    transaction.destinationAccountNumber !== operation.destinationAccountNumber
  ) {
    throw new Error("ZBL payout destination mismatch");
  }

  if (transaction.sourceAccountNumber !== env.RAAHVA_PAY_ACCOUNT) {
    throw new Error("ZBL payout source account mismatch");
  }

  return transaction;
}

async function scheduleRetry(operation, error) {
  const attempts = operation.reconciliationAttempts + 1;

  await prisma.bankOperation.updateMany({
    where: {
      id: operation.id,
      status: "PROCESSING",
    },
    data: {
      reconciliationAttempts: { increment: 1 },
      nextReconciliationAt: getRetryTime(attempts),
      lastReconciliationError:
        error instanceof Error ? error.message : String(error),
    },
  });
}

async function reconcileOperation(operation) {
  try {
    const result = await verifyTx(operation.zblReference);
    const transaction = result?.tx;

    validatePayoutTransaction(transaction, operation);

    const updated = await prisma.bankOperation.updateMany({
      where: {
        id: operation.id,
        status: "PROCESSING",
      },
      data: {
        status: "SUCCEEDED",
        reconciliationAttempts: { increment: 1 },
        nextReconciliationAt: null,
        lastReconciliationError: null,
        failureReason: null,
      },
    });

    if (updated.count === 1) {
      console.log(`Bank operation reconciled successfully: ${operation.id}`);
    } else {
      console.log(
        `Bank operation status changed before reconciliation: ${operation.id}`,
      );
    }
  } catch (error) {
    await scheduleRetry(operation, error);

    console.error(
      `Bank operation reconciliation deferred: ${operation.id}`,
      error.message,
    );
  }
}

export async function reconcileBankOperations() {
  const now = new Date();

  const operations = await prisma.bankOperation.findMany({
    where: {
      type: "PAYOUT",
      status: "PROCESSING",
      OR: [
        { nextReconciliationAt: null },
        { nextReconciliationAt: { lte: now } },
      ],
    },
    orderBy: { createdAt: "asc" },
    take: BATCH_SIZE,
  });

  for (const operation of operations) {
    await reconcileOperation(operation);
  }

  console.log(`Bank reconciliation: ${operations.length} operations checked.`);

  return operations.length;
}
