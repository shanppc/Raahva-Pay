import { previewQuote } from "../services/quote/quote-preview.service.js";
import {allQuotes } from "../services/quote/allQuotes.service.js";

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
                typeof value === "bigint" ? value.toString() : value
            )
        );

        res.status(200).json({
            status: "success", 
            data: serializedQuotes
        });
    }
    catch(error){
        return next(error);
    }
}
