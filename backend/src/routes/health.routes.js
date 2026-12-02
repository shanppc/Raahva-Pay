import express from "express";
import { prisma } from "../config/database.js";

const router = express.Router();

router.get("/health", async (req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;

        return res.status(200).json({
            status: "ok",
            message: "Raahva Pay API is running",
            database: "connected"
        });

    } catch (error) {
        return res.status(503).json({
            status: "error",
            message: "Database unavailable",
            database: "disconnected"
        });
    }
});

export default router;
