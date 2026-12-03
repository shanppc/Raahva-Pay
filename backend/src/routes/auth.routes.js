import express from "express";
import requestNonce from "../controllers/auth.controller.js"
const router = express.Router();

router.post("/nonce", requestNonce);


export default router;

