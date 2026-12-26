import { randomBytes, createHash } from "node:crypto";
import { prisma } from "../../config/database.js";
import { verifyAccountLinkToken } from "./account.service.js";

const CHALLENGE_TTL_MS = 5 * 60 * 1000;

function hashValue(value) {
  return createHash("sha256").update(value).digest("hex");
}

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export async function startAccountLink(userId) {
  const challenge = randomBytes(32).toString("hex");
  const challengeHash = hashValue(challenge);
  const expiresAt = new Date(Date.now() + CHALLENGE_TTL_MS);

  await prisma.accountLinkChallenge.upsert({
    where: { userId },
    create: {
      userId,
      challengeHash,
      expiresAt,
    },
    update: {
      challengeHash,
      expiresAt,
      consumedAt: null,
    },
  });

  return {
    challenge,
    expiresAt,
  };
}

export async function completeAccountLink(userId, token, challenge) {
  const challengeHash = hashValue(challenge);
  const now = new Date();

  // 1. Verify pending challenge.
  const pendingChallenge = await prisma.accountLinkChallenge.findUnique({
    where: { userId },
  });

  if (
    !pendingChallenge ||
    pendingChallenge.consumedAt ||
    pendingChallenge.expiresAt <= now ||
    pendingChallenge.challengeHash !== challengeHash
  ) {
    throw createError("Invalid or expired linking challenge", 400);
  }

  // 2. Prevent linking another account while one is already linked.
  const existingLink = await prisma.linkedBankAccount.findUnique({
    where: { userId },
  });

  if (existingLink) {
    throw createError("A bank account is already linked", 409);
  }

  // 3. Ask ZBL to verify and consume its temporary token.
  const verification = await verifyAccountLinkToken(token, challenge);

  if (!verification?.verified || !verification?.accountNumber) {
    throw createError("ZBL account ownership verification failed", 400);
  }

  // 4. Atomically consume our challenge and save the linked account.
  return await prisma.$transaction(async (tx) => {
    const consumed = await tx.accountLinkChallenge.updateMany({
      where: {
        userId,
        challengeHash,
        consumedAt: null,
        expiresAt: { gt: now },
      },
      data: {
        consumedAt: now,
      },
    });

    if (consumed.count !== 1) {
      throw createError("Challenge already used or expired", 400);
    }

    return await tx.linkedBankAccount.create({
      data: {
        userId,
        accountNumber: verification.accountNumber,
        bankName: "ZBL",
      },
      select: {
        id: true,
        accountNumber: true,
        bankName: true,
        linkedAt: true,
      },
    });
  });
}

export async function unlinkBankAccount(userId) {
    const result = await prisma.linkedBankAccount.deleteMany({
        where: { userId }
    });

    return result.count > 0;
}

