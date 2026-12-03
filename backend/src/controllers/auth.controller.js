import { randomBytes } from "node:crypto";
import { prisma } from "../config/database.js";
import { getAddress } from "ethers";

const NONCE_TTL_MS = 5 * 60 * 1000; // 5 minutes

async function requestNonce(req, res, next) {
  try {
    const { walletAddress } = req.body ?? {};

    if (typeof walletAddress !== "string" || !walletAddress.trim()) {
      return res.status(400).json({ error: "walletAddress is required" });
    }

    let normalizedAddress;

    try {
      normalizedAddress = getAddress(walletAddress.trim()).toLowerCase();
    } catch {
      return res.status(400).json({ error: "Invalid wallet address" });
    }    
    
    const nonce = randomBytes(32).toString("hex");
    const nonceExpiresAt = new Date(Date.now() + NONCE_TTL_MS);

    const user = await prisma.user.upsert({
      where: { walletAddress: normalizedAddress },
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

export default requestNonce;