import express from "express";

import { authenticate } from "../middlewares/auth.middleware.js";
import { previewQuoteController } from "../controllers/quote.controller.js";

const router = express.Router();

router.post("/preview", authenticate, previewQuoteController);

export default router;
