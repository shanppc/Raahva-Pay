import { previewQuote } from "../services/quote/quote-preview.service.js";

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
