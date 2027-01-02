/*
  Warnings:

  - A unique constraint covering the columns `[idempotencyKey]` on the table `BlockchainOperation` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "BlockchainOperation" ADD COLUMN     "idempotencyKey" TEXT,
ADD COLUMN     "lastReconciliationError" TEXT,
ADD COLUMN     "nextReconciliationAt" TIMESTAMPTZ(3),
ADD COLUMN     "nonce" BIGINT,
ADD COLUMN     "rawTransaction" TEXT,
ADD COLUMN     "reconciliationAttempts" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE UNIQUE INDEX "BlockchainOperation_idempotencyKey_key" ON "BlockchainOperation"("idempotencyKey");
