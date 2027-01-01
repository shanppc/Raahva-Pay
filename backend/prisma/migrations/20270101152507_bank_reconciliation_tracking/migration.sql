-- AlterTable
ALTER TABLE "BankOperation" ADD COLUMN     "lastReconciliationError" TEXT,
ADD COLUMN     "nextReconciliationAt" TIMESTAMPTZ(3),
ADD COLUMN     "reconciliationAttempts" INTEGER NOT NULL DEFAULT 0;
