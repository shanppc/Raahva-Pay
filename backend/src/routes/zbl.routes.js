import express from "express";
const router = express.Router();

import {verifyCustomerAccount, verifyTxn} from "../controllers/zbl.controller.js";
import{authenticate} from "../middlewares/auth.middleware.js";

router.use(authenticate);

router.get("/account/verify/:accountNumber", verifyCustomerAccount);
router.get("/transaction/verify/:reference", verifyTxn);


export default router;