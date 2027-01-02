import { reconcileBlockchainOperations } from "./blockchain-reconciliation.service.js";

const RECONCILIATION_INTERVAL = 30_000;

let reconciliationInterval = null;
let isRunning = false;

async function runReconciliation() {
  if (isRunning) {
    console.log("Blockchain reconciliation already running. Skipping.");
    return;
  }

  isRunning = true;

  try {
    await reconcileBlockchainOperations();
  } catch (error) {
    console.error("Blockchain reconciliation worker error:", error);
  } finally {
    isRunning = false;
  }
}

export function startBlockchainReconciliationWorker() {
  if (reconciliationInterval) {
    console.log("Blockchain reconciliation worker already started.");
    return;
  }

  console.log("Blockchain reconciliation worker started.");

  // Run once immediately at startup.
  void runReconciliation();

  // Then run every 30 seconds.
  reconciliationInterval = setInterval(
    runReconciliation,
    RECONCILIATION_INTERVAL,
  );
}

export function stopBlockchainReconciliationWorker() {
  if (reconciliationInterval) {
    clearInterval(reconciliationInterval);
    reconciliationInterval = null;
    console.log("Blockchain reconciliation worker stopped.");
  }
}
