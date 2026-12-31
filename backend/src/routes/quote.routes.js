import express from "express";

import { authenticate } from "../middlewares/auth.middleware.js";
import {
  previewQuoteController,
  getAllQuotes,
  getQuote,
  createOnRampAuthorizationController,
} from "../controllers/quote.controller.js";
import { processOffRampSettlementController } from "../controllers/processSettment.controller.js";

const router = express.Router();

router.use(authenticate);

router.post("/preview", previewQuoteController);
router.get("/", getAllQuotes);
router.get("/:quoteId", getQuote);
router.post(
  "/onramp/:quoteId/authorization",
  createOnRampAuthorizationController,
);
router.post("/settle/offramp/:quoteId", processOffRampSettlementController);

export default router;
