-- CreateTable
CREATE TABLE "LinkedBankAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "bankName" TEXT NOT NULL DEFAULT 'ZBL',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "linkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LinkedBankAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountLinkChallenge" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "challengeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccountLinkChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LinkedBankAccount_userId_key" ON "LinkedBankAccount"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "LinkedBankAccount_accountNumber_key" ON "LinkedBankAccount"("accountNumber");

-- CreateIndex
CREATE UNIQUE INDEX "AccountLinkChallenge_userId_key" ON "AccountLinkChallenge"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "AccountLinkChallenge_challengeHash_key" ON "AccountLinkChallenge"("challengeHash");

-- CreateIndex
CREATE INDEX "AccountLinkChallenge_expiresAt_idx" ON "AccountLinkChallenge"("expiresAt");

-- AddForeignKey
ALTER TABLE "LinkedBankAccount" ADD CONSTRAINT "LinkedBankAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountLinkChallenge" ADD CONSTRAINT "AccountLinkChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
