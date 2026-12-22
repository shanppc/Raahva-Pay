import express from "express";

import { authenticate } from "../middlewares/auth.middleware.js";
import { previewQuoteController, getAllQuotes , getQuote} from "../controllers/quote.controller.js";

const router = express.Router();

router.post("/preview", authenticate, previewQuoteController);
router.get("/",authenticate, getAllQuotes );
router.get("/:quoteId", authenticate, getQuote );

export default router;
