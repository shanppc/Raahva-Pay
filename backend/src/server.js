import app from "./app.js";
import { prisma } from "./config/database.js";
import { env } from "./config/env.js";
import { startEventWorker } from "./services/blockchain/event-worker.service.js";
import { recoverEvents } from "./services/blockchain/event-recovery.service.js";
import { startEventRecoveryWorker } from "./services/blockchain/event-recovery-worker.service.js";
import { startBankReconciliationWorker } from "./services/zbl/bank-reconciliation-worker.service.js";
import { startBlockchainReconciliationWorker } from "./services/blockchain/blockchain-reconciliation-worker.service.js";

let server;
let isShuttingDown = false;

async function startServer() {
  try {
    await prisma.$connect();

    await recoverEvents({ recoverStale: true });
    // Start workers //
    startEventWorker();
    // woker which runs perodiacly
    startEventRecoveryWorker();
    startBankReconciliationWorker();
    startBlockchainReconciliationWorker();

    server = app.listen(env.PORT, () => {
      console.log(`Raahva Pay API running on port ${env.PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);

    await prisma.$disconnect();
    process.exit(1);
  }
}

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} received. Shutting down server...`);

  if (server) {
    server.close(async () => {
      try {
        await prisma.$disconnect();
        console.log("Database disconnected. Server stopped.");
        console.log("Shutdown completed successfully.");
        process.exit(0);
      } catch (error) {
        console.error("Error during shutdown:", error);
        process.exit(1);
      }
    });
  } else {
    await prisma.$disconnect();
    process.exit(0);
  }
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

startServer();
