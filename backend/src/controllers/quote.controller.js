import { previewQuote } from "../services/quote/quote-preview.service.js";
import { allQuotes, quote } from "../services/quote/allQuotes.service.js";
import { createOnRampAuthorization } from "../services/onramp/createOnRampAuthorization.service.js";
import { createOffRampAuthorization } from "../services/offramp/createOffRampAuthorization.service.js";

export async function previewQuoteController(req, res, next) {
  try {
    const { rampType, amount } = req.body ?? {};

    const preview = await previewQuote({
      rampType,
      amount,
    });

    return res.status(200).json({
      status: "success",
      data: preview,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getAllQuotes(req, res, next) {
  try {
    const userId = req.auth.userId;

    const quotes = await allQuotes(userId);

    const serializedQuotes = JSON.parse(
      JSON.stringify(quotes, (key, value) =>
        typeof value === "bigint" ? value.toString() : value,
      ),
    );

    res.status(200).json({
      status: "success",
      data: serializedQuotes,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getQuote(req, res, next) {
  try {
    const quoteId = req.params.quoteId;

    const Quote = await quote(req.auth.userId, quoteId);

    if (Quote?.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "quote not available",
      });
    }

    res.status(200).json({
      status: "success",
      data: Quote,
    });
  } catch (error) {
    next(error);
  }
}

export async function createOnRampAuthorizationController(req, res, next) {
  try {
    const { quoteId } = req.params;
    const userId = req.auth.userId;

    if (!/^\d+$/.test(quoteId) || BigInt(quoteId) === 0n) {
      return res.status(400).json({
        success: false,
        message: "Invalid quote ID",
      });
    }

    const data = await createOnRampAuthorization(userId, quoteId);

    return res.status(200).json({
      success: true,
      message: "OnRamp authorization created successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
}

export async function createOffRampAuthorizationController(req, res, next) {
  try {
    const { quoteId } = req.params;

    if (!/^\d+$/.test(quoteId) || BigInt(quoteId) === 0n) {
      return res.status(400).json({
        success: false,
        message: "Invalid quote ID",
      });
    }

    const authorization = await createOffRampAuthorization(
      req.auth.userId,
      quoteId,
    );

    return res.status(200).json({
      success: true,
      message: "Off-Ramp authorization created successfully",
      data: authorization,
    });
  } catch (error) {
    next(error);
  }
}
