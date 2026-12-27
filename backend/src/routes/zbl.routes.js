import express from "express";
const router = express.Router();

import {
  verifyCustomerAccount,
  verifyTxn,
  startAccountLinking,
  completeAccountLinking,
  unlinkBankAccountController,
  verifyOnRampPaymentController,
} from "../controllers/zbl.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";

router.use(authenticate);

router.get("/account/verify/:accountNumber", verifyCustomerAccount);
router.get("/transaction/verify/:reference", verifyTxn);
router.post("/account/link/start", startAccountLinking);
router.post("/account/link/complete", completeAccountLinking);
router.delete("/account/link", unlinkBankAccountController);
router.post("/onramp/verify", verifyOnRampPaymentController);

export default router;
