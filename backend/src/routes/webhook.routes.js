import express from "express";

import {
    verifyAlchemySignature,
} from "../middlewares/alchemy-webhook.middleware.js";

import {
    receiveAlchemyWebhook,
} from "../controllers/alchemy-webhook.controller.js";

const router = express.Router();

router.post(
    "/alchemy",
    verifyAlchemySignature,
    receiveAlchemyWebhook
);

export default router;