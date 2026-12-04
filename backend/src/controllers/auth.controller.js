import { randomBytes } from "node:crypto";
import { getAddress, verifyMessage } from "ethers";
import { prisma } from "../config/database.js";
import jwt from "jsonwebtoken";
import {env} from "../config/env.js"

const NONCE_TTL_MS = 15 * 60 * 1000;

// 1. Request nonce
export async function requestNonce(req, res, next) {
  try {
    const { walletAddress } = req.body ?? {};

    if (
      typeof walletAddress !== "string" ||
      !walletAddress.trim()
    ) {
      return res.status(400).json({
        error: "walletAddress is required",
      });
    }

    let normalizedAddress;

    try {
      normalizedAddress = getAddress(
        walletAddress.trim()
      ).toLowerCase();
    } catch {
      return res.status(400).json({
        error: "Invalid wallet address",
      });
    }

    const nonce = randomBytes(32).toString("hex");

    const nonceExpiresAt = new Date(
      Date.now() + NONCE_TTL_MS
    );

    const user = await prisma.user.upsert({
      where: {
        walletAddress: normalizedAddress,
      },
      create: {
        walletAddress: normalizedAddress,
        nonce,
        nonceExpiresAt,
      },
      update: {
        nonce,
        nonceExpiresAt,
      },
    });

    return res.status(201).json({
      message: "Nonce generated successfully",
      nonce: user.nonce,
      nonceExpiresAt: user.nonceExpiresAt,
    });

  } catch (err) {
    return next(err);
  }
}

// 2. Construct authentication message
function createAuthMessage(walletAddress, nonce) {
  return `Raahva Pay Authentication
  Wallet: ${walletAddress}
  Nonce: ${nonce}
  Purpose: Sign in to Raahva Pay`;
}

// 3. Verify wallet signature
export async function verifySignature(req, res, next) {
  try {
    const { walletAddress, signature } = req.body ?? {};

    if (
      typeof walletAddress !== "string" ||
      !walletAddress.trim()
    ) {
      return res.status(400).json({
        error: "walletAddress is required",
      });
    }

    if (typeof signature !== "string" || !signature.trim()) {
        return res.status(400).json({
          error: "signature is required",
        });
    }

    let normalizedAddress;

    try {
      normalizedAddress = getAddress(
        walletAddress.trim()
      ).toLowerCase();
    } catch {
      return res.status(400).json({
        error: "Invalid wallet address",
      });
    }


    // Find user in database

    const user = await prisma.user.findUnique({
      where: {
        walletAddress: normalizedAddress,
      },
    });

    if (!user) {
      return res.status(401).json({
        error: "Authentication failed",
      });
    }


    // Check whether nonce exists

    if (!user.nonce || !user.nonceExpiresAt) {
      return res.status(401).json({
        error: "No active nonce. Request a new nonce.",
      });
    }


    // Check nonce expiration

    if (user.nonceExpiresAt <= new Date()) {
      return res.status(401).json({
        error: "Nonce expired. Request a new nonce.",
      });
    }

    // Reconstruct the exact message signed by frontend
    const message = createAuthMessage(
      user.walletAddress,
      user.nonce
    );


    // Recover the signing wallet

    let recoveredAddress;

    try {
      recoveredAddress = getAddress(verifyMessage(message, signature) ).toLowerCase();

    } catch {
      return res.status(401).json({
        error: "Invalid signature",
      });
    }


    // Compare recovered wallet with requested wallet

    if (recoveredAddress !== normalizedAddress) {
      return res.status(401).json({
        error: "Signature does not match wallet address",
      });
    }


    // Atomically consume nonce

    const result = await prisma.user.updateMany({
      where: {
        id: user.id,
        nonce: user.nonce,
        nonceExpiresAt: {
          gt: new Date(),
        },
      },
      data: {
        nonce: null,
        nonceExpiresAt: null,
      },
    });

    // If another request already consumed the nonce,
    // this request must not authenticate.

    if (result.count !== 1) {
      return res.status(401).json({
        error: "Nonce expired or already used. Request a new nonce.",
      });
    }


const token = jwt.sign(
  {},
  env.JWT_SECRET,
  {
    subject: user.id,
    expiresIn: "1h",
    algorithm: "HS256",
    issuer: "raahva-pay",
    audience: "raahva-pay-api",
  }
);

return res.status(200).json({
  message: "Wallet signature verified successfully",
  authenticated: true,
  walletAddress: user.walletAddress,
  token,
});

  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const user = await prisma.user.findUnique({
      where: {
        id: req.auth.userId,
      },
      select: {
        id: true,
        walletAddress: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        error: "User not found",
      });
    }

    return res.status(200).json({
      authenticated: true,
      user,
    });

  } catch (err) {
    return next(err);
  }
}

