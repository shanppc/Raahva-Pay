import { reconcileBankOperations } from "./bank-reconciliation.service.js";

const RECOVERY_INTERVAL = 30_000;

let workerRunning = false;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runWorker() {
  while (workerRunning) {
    try {
      await reconcileBankOperations();
    } catch (error) {
      console.error("Bank reconciliation worker error:", error);
    }

    if (workerRunning) {
      await sleep(RECOVERY_INTERVAL);
    }
  }
}

export function startBankReconciliationWorker() {
  if (workerRunning) return;

  workerRunning = true;

  console.log("Bank reconciliation worker started");

  void runWorker();
}
