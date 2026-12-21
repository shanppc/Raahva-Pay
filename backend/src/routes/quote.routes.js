import express from "express";

import { authenticate } from "../middlewares/auth.middleware.js";
import { previewQuoteController, getAllQuotes } from "../controllers/quote.controller.js";

const router = express.Router();

router.post("/preview", authenticate, previewQuoteController);
router.get("/",authenticate, getAllQuotes )

export default router;
