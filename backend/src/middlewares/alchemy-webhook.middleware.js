import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";

export function verifyAlchemySignature(req, res, next) {
    const signature = req.get("X-Alchemy-Signature");

    // Reject missing or malformed signatures
    if (!signature || !/^[a-fA-F0-9]{64}$/.test(signature)) {
        return res.status(401).json({
            status: "error",
            message: "Invalid webhook signature",
        });
    }

    // Ensure the original request body is available
    if (!Buffer.isBuffer(req.body)) {
        return res.status(400).json({
            status: "error",
            message: "Invalid webhook request body",
        });
    }

    // Calculate expected HMAC-SHA256 signature
    const expectedSignature = createHmac(
        "sha256",
        env.ALCHEMY_WEBHOOK_SIGNING_KEY
    )
        .update(req.body)
        .digest();

    const receivedSignature = Buffer.from(signature, "hex");

    // Compare signatures safely
    if (!timingSafeEqual(expectedSignature, receivedSignature)) {
        return res.status(401).json({
            status: "error",
            message: "Invalid webhook signature",
        });
    }

    // Signature is valid
    next();
}
