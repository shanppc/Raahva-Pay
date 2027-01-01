import { recoverEvents } from "./event-recovery.service.js";

const RECOVERY_INTERVAL = 30_000;

let recoveryWorkerRunning = false;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runRecoveryWorker() {
  while (recoveryWorkerRunning) {
    await sleep(RECOVERY_INTERVAL);

    if (!recoveryWorkerRunning) {
      break;
    }

    try {
      await recoverEvents();
    } catch (error) {
      console.error("Event recovery worker failed:", error);
    }
  }
}

export function startEventRecoveryWorker() {
  if (recoveryWorkerRunning) {
    return;
  }

  recoveryWorkerRunning = true;

  console.log("Blockchain event recovery worker started");

  void runRecoveryWorker();
}
