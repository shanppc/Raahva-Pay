-- CreateTable
CREATE TABLE "BlockchainSyncState" (
    "id" TEXT NOT NULL,
    "chainId" BIGINT NOT NULL,
    "contractAddress" VARCHAR(42) NOT NULL,
    "nextBlockToProcess" BIGINT NOT NULL,
    "lastProcessedBlockHash" VARCHAR(66),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlockchainSyncState_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BlockchainSyncState_chainId_contractAddress_key" ON "BlockchainSyncState"("chainId", "contractAddress");
