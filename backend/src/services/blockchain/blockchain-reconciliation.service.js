import { prisma } from "../../config/database.js";
import { provider } from "../../config/blockchain.js";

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

async function scheduleRetry(operation, error) {
  const attempts = operation.reconciliationAttempts + 1;

  const updated = await prisma.blockchainOperation.updateMany({
    where: {
      id: operation.id,
      status: "SUBMITTED",
    },
    data: {
      reconciliationAttempts: { increment: 1 },
      nextReconciliationAt: getRetryTime(attempts),
      lastReconciliationError:
        error instanceof Error ? error.message : String(error),
    },
  });

  if (updated.count === 0) {
    console.log(`Blockchain operation already updated: ${operation.id}`);
  }
}

async function reconcileOperation(operation) {
  try {
    const receipt = await provider.getTransactionReceipt(operation.txHash);

    // No receipt means the transaction is still pending or not yet visible.
    if (!receipt) {
      await scheduleRetry(
        operation,
        new Error("Transaction receipt not available yet"),
      );

      console.log(`Blockchain transaction still pending: ${operation.txHash}`);
      return;
    }

    if (receipt.hash.toLowerCase() !== operation.txHash.toLowerCase()) {
      throw new Error("Transaction receipt hash mismatch");
    }

    if (receipt.status === 1) {
      const updated = await prisma.blockchainOperation.updateMany({
        where: {
          id: operation.id,
          status: "SUBMITTED",
        },
        data: {
          status: "CONFIRMED",
          blockNumber: BigInt(receipt.blockNumber),
          confirmedAt: new Date(),
          reconciliationAttempts: { increment: 1 },
          nextReconciliationAt: null,
          lastReconciliationError: null,
          failureReason: null,
        },
      });

      if (updated.count === 1) {
        console.log(`Blockchain operation confirmed: ${operation.id}`);
      }

      return;
    }

    if (receipt.status === 0) {
      const updated = await prisma.blockchainOperation.updateMany({
        where: {
          id: operation.id,
          status: "SUBMITTED",
        },
        data: {
          status: "FAILED",
          blockNumber: BigInt(receipt.blockNumber),
          confirmedAt: new Date(),
          reconciliationAttempts: { increment: 1 },
          nextReconciliationAt: null,
          lastReconciliationError: null,
          failureReason: "Blockchain transaction reverted",
        },
      });

      if (updated.count === 1) {
        console.error(`Blockchain operation reverted: ${operation.id}`);
      }

      return;
    }

    throw new Error(`Unexpected transaction receipt status: ${receipt.status}`);
  } catch (error) {
    await scheduleRetry(operation, error);

    console.error(
      `Blockchain reconciliation deferred: ${operation.id}`,
      error.message,
    );
  }
}

export async function reconcileBlockchainOperations() {
  const now = new Date();

  const operations = await prisma.blockchainOperation.findMany({
    where: {
      type: "SETTLE_OFF_RAMP",
      status: "SUBMITTED",
      txHash: { not: null },
      OR: [
        { nextReconciliationAt: null },
        { nextReconciliationAt: { lte: now } },
      ],
    },
    orderBy: { submittedAt: "asc" },
    take: BATCH_SIZE,
  });

  for (const operation of operations) {
    await reconcileOperation(operation);
  }

  console.log(
    `Blockchain reconciliation: ${operations.length} operations checked.`,
  );

  return operations.length;
}
