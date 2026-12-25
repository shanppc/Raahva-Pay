import express from "express";
const router = express.Router();

import {verifyCustomerAccount} from "../controllers/zbl.controller.js";
import{authenticate} from "../middlewares/auth.middleware.js";

router.use(authenticate);

router.post("/account/verify", verifyCustomerAccount);

export default router;