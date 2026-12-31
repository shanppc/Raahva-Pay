import express from "express";

import { authenticate } from "../middlewares/auth.middleware.js";
import {
  previewQuoteController,
  getAllQuotes,
  getQuote,
  createOnRampAuthorizationController,
  createOffRampAuthorizationController,
} from "../controllers/quote.controller.js";

const router = express.Router();

router.use(authenticate);

router.post("/preview", previewQuoteController);
router.get("/", getAllQuotes);
router.get("/:quoteId", getQuote);
router.post(
  "/onramp/:quoteId/authorization",
  createOnRampAuthorizationController,
);
router.post(
  "/offramp/:quoteId/authorization",
  createOffRampAuthorizationController,
);

export default router;
