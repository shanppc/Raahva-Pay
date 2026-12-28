import { verifyAccount } from "../services/zbl/account.service.js";
import { verifyTx } from "../services/zbl/tx.service.js";
import {
  startAccountLink,
  completeAccountLink,
  unlinkBankAccount,
} from "../services/zbl/account-link.service.js";
import { verifyOnRampPayment } from "../services/zbl/getOnRampData.service.js";
import { initiateOffRampPayout } from "../services/zbl/offRampPayout.service.js";

export async function verifyCustomerAccount(req, res) {
  try {
    const accountNumber = req.params.accountNumber;

    // Validate account number //
    if (typeof accountNumber !== "string" || !/^\d{10}$/.test(accountNumber)) {
      return res.status(400).json({
        status: "error",
        message: "Valid 10-digit account number is required",
      });
    }

    const account = await verifyAccount(accountNumber);

    if (!account) {
      return res.status(404).json({
        status: "error",
        message: "account not found",
      });
    }

    return res.status(200).json({
      status: "success",
      account,
    });
  } catch (error) {
    if (error.code === "ZBL_HTTP_ERROR") {
      if (error.status === 404) {
        return res.status(404).json({
          status: "error",
          message: "Bank account not found",
        });
      }

      if (error.status === 401 || error.status === 403) {
        console.error("ZBL internal authentication failed:", error.message);

        return res.status(502).json({
          status: "error",
          message: "Bank service authentication error",
        });
      }

      console.error("ZBL HTTP error:", {
        status: error.status,
        message: error.message,
      });

      return res.status(502).json({
        status: "error",
        message: "Bank service returned an error",
      });
    }

    if (error.code === "ZBL_TIMEOUT_ERROR") {
      console.error("ZBL request timed out:", error.message);

      return res.status(504).json({
        status: "error",
        message: "Bank service timed out",
      });
    }

    if (error.code === "ZBL_NETWORK_ERROR") {
      console.error("ZBL network error:", error.message);

      return res.status(503).json({
        status: "error",
        message: "Bank service is currently unavailable",
      });
    }

    console.error("Account verification error:", error);

    return res.status(500).json({
      status: "error",
      message: "Internal server error",
    });
  }
}

export async function verifyTxn(req, res) {
  try {
    const reference = req.params.reference;

    // Validate reference  //
    if (
      typeof reference !== "string" ||
      reference.trim().length === 0 ||
      reference.length > 100
    ) {
      return res.status(400).json({
        status: "error",
        message: "Valid transaction reference is required",
      });
    }

    const tx = await verifyTx(reference);

    return res.status(200).json({
      status: "success",
      tx,
    });
  } catch (error) {
    if (error.code === "ZBL_HTTP_ERROR") {
      if (error.status === 404) {
        return res.status(404).json({
          status: "error",
          message: "Tx not found",
        });
      }

      if (error.status === 401 || error.status === 403) {
        console.error("ZBL internal authentication failed:", error.message);

        return res.status(502).json({
          status: "error",
          message: "Bank service authentication error",
        });
      }

      console.error("ZBL HTTP error:", {
        status: error.status,
        message: error.message,
      });

      return res.status(502).json({
        status: "error",
        message: "Bank service returned an error",
      });
    }

    if (error.code === "ZBL_TIMEOUT_ERROR") {
      console.error("ZBL request timed out:", error.message);

      return res.status(504).json({
        status: "error",
        message: "Bank service timed out",
      });
    }

    if (error.code === "ZBL_NETWORK_ERROR") {
      console.error("ZBL network error:", error.message);

      return res.status(503).json({
        status: "error",
        message: "Bank service is currently unavailable",
      });
    }

    console.error("Tx verification error:", error);

    return res.status(500).json({
      status: "error",
      message: "Internal server error",
    });
  }
}

export async function startAccountLinking(req, res, next) {
  try {
    const userId = req.auth.userId;

    const result = await startAccountLink(userId);

    return res.status(201).json({
      message: "Account linking started",
      ...result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function completeAccountLinking(req, res, next) {
  try {
    const { token, challenge } = req.body;

    if (
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/i.test(token) ||
      typeof challenge !== "string" ||
      !/^[a-f0-9]{64}$/i.test(challenge)
    ) {
      return res.status(400).json({
        error: "Invalid token or challenge",
      });
    }

    const linkedAccount = await completeAccountLink(
      req.auth.userId,
      token,
      challenge,
    );

    return res.status(200).json({
      message: "ZBL bank account linked successfully",
      account: linkedAccount,
    });
  } catch (error) {
    console.log("ZBL verification error:", {
      code: error.code,
      status: error.status,
      body: error.body,
      message: error.message,
    });
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        error: error.message,
      });
    }

    if (error.code === "ZBL_HTTP_ERROR" && error.status === 401) {
      return res.status(400).json({
        error: "ZBL token is invalid, expired, or already consumed",
      });
    }

    if (error.code === "P2002") {
      return res.status(409).json({
        error: "This bank account is already linked",
      });
    }

    return next(error);
  }
}

export async function unlinkBankAccountController(req, res, next) {
  try {
    const userId = req.auth.userId;

    const unlinked = await unlinkBankAccount(userId);

    if (!unlinked) {
      return res.status(404).json({
        error: "No linked bank account found",
      });
    }

    return res.status(200).json({
      message: "ZBL bank account unlinked successfully",
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyOnRampPaymentController(req, res) {
  const { quoteId, reference } = req.body;

  if (typeof quoteId !== "string" || !/^\d+$/.test(quoteId)) {
    return res.status(400).json({
      status: "error",
      message: "Invalid quote ID",
    });
  }

  const result = await verifyOnRampPayment(req.auth.userId, quoteId, reference);

  return res.status(200).json({
    status: "success",
    message: "OnRamp payment verified successfully",
    data: result,
  });
}

export async function initiateOffRampPayoutController(req, res, next) {
  try {
    const { quoteId } = req.body;

    if (typeof quoteId !== "string" || !/^\d+$/.test(quoteId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid quote ID",
      });
    }

    const result = await initiateOffRampPayout(req.auth.userId, quoteId);

    return res.status(200).json({
      success: true,
      message: "Off-Ramp payout processed successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
