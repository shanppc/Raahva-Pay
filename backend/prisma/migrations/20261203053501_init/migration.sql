-- CreateEnum
CREATE TYPE "RampType" AS ENUM ('ON_RAMP', 'OFF_RAMP');

-- CreateEnum
CREATE TYPE "RampStatus" AS ENUM ('QUOTE_CREATED', 'FUNDED', 'PROOF_SUBMITTED', 'SETTLED', 'REFUNDED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "ProofStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'CONSUMED');

-- CreateEnum
CREATE TYPE "ProofSource" AS ENUM ('CUSTOMER', 'BANK');

-- CreateEnum
CREATE TYPE "BankOperationType" AS ENUM ('DEPOSIT', 'PAYOUT');

-- CreateEnum
CREATE TYPE "BankOperationStatus" AS ENUM ('INITIATED', 'PROCESSING', 'SUCCEEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "BlockchainOperationType" AS ENUM ('CREATE_QUOTE', 'FUND_OFF_RAMP', 'SUBMIT_ON_RAMP_PROOF', 'SETTLE_ON_RAMP', 'SETTLE_OFF_RAMP', 'REFUND_OFF_RAMP', 'EXPIRE_QUOTE', 'EXTEND_ON_RAMP', 'SUPPLY_LIQUIDITY', 'WITHDRAW_FEES');

-- CreateEnum
CREATE TYPE "BlockchainOperationStatus" AS ENUM ('PENDING', 'SUBMITTED', 'CONFIRMED', 'FAILED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "walletAddress" VARCHAR(42) NOT NULL,
    "nonce" TEXT,
    "nonceExpiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RampRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "onChainQuoteId" DECIMAL(78,0) NOT NULL,
    "chainId" BIGINT NOT NULL,
    "contractAddress" VARCHAR(42) NOT NULL,
    "rampType" "RampType" NOT NULL,
    "status" "RampStatus" NOT NULL DEFAULT 'QUOTE_CREATED',
    "pkrAmount" DECIMAL(78,0) NOT NULL,
    "usdcAmount" DECIMAL(78,0) NOT NULL,
    "fee" DECIMAL(78,0) NOT NULL,
    "exchangeRate" DECIMAL(78,0) NOT NULL,
    "feeRate" SMALLINT NOT NULL,
    "extensionCount" SMALLINT NOT NULL DEFAULT 0,
    "expireAt" TIMESTAMP(3) NOT NULL,
    "settlementDeadline" TIMESTAMP(3),
    "quotedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RampRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentProof" (
    "id" TEXT NOT NULL,
    "rampRequestId" TEXT NOT NULL,
    "source" "ProofSource" NOT NULL,
    "rampType" "RampType" NOT NULL,
    "bankTxIdHash" VARCHAR(66) NOT NULL,
    "status" "ProofStatus" NOT NULL DEFAULT 'PENDING',
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedAt" TIMESTAMP(3),
    "verifiedBy" VARCHAR(42),
    "rejectionReason" TEXT,
    "bankOperationId" TEXT,

    CONSTRAINT "PaymentProof_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BankOperation" (
    "id" TEXT NOT NULL,
    "rampRequestId" TEXT NOT NULL,
    "type" "BankOperationType" NOT NULL,
    "status" "BankOperationStatus" NOT NULL DEFAULT 'INITIATED',
    "idempotencyKey" TEXT NOT NULL,
    "zblReference" TEXT,
    "amountPkr" DECIMAL(78,0) NOT NULL,
    "failureReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BankOperation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlockchainOperation" (
    "id" TEXT NOT NULL,
    "rampRequestId" TEXT,
    "type" "BlockchainOperationType" NOT NULL,
    "status" "BlockchainOperationStatus" NOT NULL DEFAULT 'PENDING',
    "chainId" BIGINT NOT NULL,
    "contractAddress" VARCHAR(42) NOT NULL,
    "txHash" VARCHAR(66),
    "blockNumber" BIGINT,
    "fromAddress" VARCHAR(42),
    "toAddress" VARCHAR(42),
    "submittedAt" TIMESTAMP(3),
    "confirmedAt" TIMESTAMP(3),
    "failureReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlockchainOperation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OperatorAction" (
    "id" TEXT NOT NULL,
    "rampRequestId" TEXT NOT NULL,
    "operatorAddress" VARCHAR(42) NOT NULL,
    "action" VARCHAR(50) NOT NULL,
    "reason" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OperatorAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_walletAddress_key" ON "User"("walletAddress");

-- CreateIndex
CREATE INDEX "RampRequest_userId_createdAt_idx" ON "RampRequest"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "RampRequest_status_createdAt_idx" ON "RampRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "RampRequest_rampType_status_idx" ON "RampRequest"("rampType", "status");

-- CreateIndex
CREATE UNIQUE INDEX "RampRequest_chainId_contractAddress_onChainQuoteId_key" ON "RampRequest"("chainId", "contractAddress", "onChainQuoteId");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentProof_rampRequestId_key" ON "PaymentProof"("rampRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentProof_bankOperationId_key" ON "PaymentProof"("bankOperationId");

-- CreateIndex
CREATE INDEX "PaymentProof_status_submittedAt_idx" ON "PaymentProof"("status", "submittedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentProof_rampType_bankTxIdHash_key" ON "PaymentProof"("rampType", "bankTxIdHash");

-- CreateIndex
CREATE UNIQUE INDEX "BankOperation_idempotencyKey_key" ON "BankOperation"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "BankOperation_zblReference_key" ON "BankOperation"("zblReference");

-- CreateIndex
CREATE INDEX "BankOperation_rampRequestId_idx" ON "BankOperation"("rampRequestId");

-- CreateIndex
CREATE INDEX "BankOperation_status_createdAt_idx" ON "BankOperation"("status", "createdAt");

-- CreateIndex
CREATE INDEX "BlockchainOperation_rampRequestId_idx" ON "BlockchainOperation"("rampRequestId");

-- CreateIndex
CREATE INDEX "BlockchainOperation_chainId_status_idx" ON "BlockchainOperation"("chainId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "BlockchainOperation_chainId_txHash_key" ON "BlockchainOperation"("chainId", "txHash");

-- CreateIndex
CREATE INDEX "OperatorAction_rampRequestId_createdAt_idx" ON "OperatorAction"("rampRequestId", "createdAt");

-- AddForeignKey
ALTER TABLE "RampRequest" ADD CONSTRAINT "RampRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentProof" ADD CONSTRAINT "PaymentProof_rampRequestId_fkey" FOREIGN KEY ("rampRequestId") REFERENCES "RampRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentProof" ADD CONSTRAINT "PaymentProof_bankOperationId_fkey" FOREIGN KEY ("bankOperationId") REFERENCES "BankOperation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankOperation" ADD CONSTRAINT "BankOperation_rampRequestId_fkey" FOREIGN KEY ("rampRequestId") REFERENCES "RampRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlockchainOperation" ADD CONSTRAINT "BlockchainOperation_rampRequestId_fkey" FOREIGN KEY ("rampRequestId") REFERENCES "RampRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OperatorAction" ADD CONSTRAINT "OperatorAction_rampRequestId_fkey" FOREIGN KEY ("rampRequestId") REFERENCES "RampRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
