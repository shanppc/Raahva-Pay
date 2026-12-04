import express from "express";

import {
  requestNonce,
  verifySignature, 
  getMe
} from "../controllers/auth.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.post("/nonce", requestNonce);
router.post("/verify", verifySignature);
router.get("/me", authenticate, getMe)

export default router;
