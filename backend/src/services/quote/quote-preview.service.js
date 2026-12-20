import { getQuotePreviewState } from "./quote-state.service.js";

import {
    calculateOnRampQuote,
    calculateOffRampQuote,
} from "./quote-calculation.service.js";

import { validateQuotePreviewState } from "./quote-validation.service.js";

const USDC_PRECISION = 10n ** 18n;
const RATE_PRECISION = 10n ** 8n;
const BASIS_POINTS = 10_000n;

// Convert human-readable USDC into 18-decimal base units.
// Example: "10.5" -> 10500000000000000000n
function parseUsdcAmount(value) {
    if (
        typeof value !== "string" ||
        !/^\d+(\.\d{1,18})?$/.test(value)
    ) {
        throw new TypeError("USDC amount must be a valid decimal string (max 18 decimals)");
    }

    const [whole, fraction = ""] = value.split(".");

    const wholeUnits = BigInt(whole) * USDC_PRECISION;
    const fractionalUnits = BigInt(fraction.padEnd(18, "0"));

    const amount = wholeUnits + fractionalUnits;

    if (amount <= 0n) {
        throw new RangeError("Amount must be greater than zero");
    }

    return amount;
}

// Convert base units into a human-readable decimal string.
function formatUnits(value, precision) {
    const whole = value / precision;
    const fraction = value % precision;

    return `${whole}.${fraction.toString().padStart(
        precision.toString().length - 1,
        "0"
    )}`;
}

export async function previewQuote({ rampType, amount }) {
    if (rampType !== "ON_RAMP" && rampType !== "OFF_RAMP") {
        throw new TypeError("Invalid ramp type");
    }

    // 1. Retrieve current blockchain state.
    const state = await getQuotePreviewState();

    let calculatedQuote;

    if (rampType === "ON_RAMP") {
        calculatedQuote = calculateOnRampQuote(
            amount,
            state.exchangeRate.toString()
        );  

        calculatedQuote.fee =
            (calculatedQuote.usdcAmount * state.feeRate) /
            BASIS_POINTS;
    } else {
        const usdcAmount = parseUsdcAmount(amount);

        calculatedQuote = calculateOffRampQuote(
            usdcAmount.toString(),
            state.exchangeRate.toString(),
            state.feeRate.toString()
        );
    }

    // 3. Validate blockchain state and liquidity.
    validateQuotePreviewState(
        state,
        rampType,
        calculatedQuote
    );

    // 4. Return a human-readable indicative preview.
    return {
        rampType,
        pkrAmount: calculatedQuote.pkrAmount.toString(),
        usdcAmount: formatUnits(
            calculatedQuote.usdcAmount,
            USDC_PRECISION
        ),
        fee: formatUnits(
            calculatedQuote.fee,
            USDC_PRECISION
        ),
        exchangeRate: formatUnits(
            state.exchangeRate,
            RATE_PRECISION
        ),
        feeRate: state.feeRate.toString(),
        rateUpdatedAt: new Date(
            Number(state.rateUpdatedAt) * 1000
        ).toISOString(),
        previewedAt: new Date().toISOString(),
        isIndicative: true,
    };
}
