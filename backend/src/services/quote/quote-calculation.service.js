const USDC_PRECISION = 10n ** 18n;
const RATE_PRECISION = 10n ** 8n;

const BASIS_POINTS = 10_000n;
const MAX_FEE_RATE = 500n;

const PRECISION = USDC_PRECISION * RATE_PRECISION;
const MIN_USDC_AMOUNT = 5n * USDC_PRECISION;

const MIN_EXCHANGE_RATE = 100n * RATE_PRECISION;
const MAX_EXCHANGE_RATE = 1000n * RATE_PRECISION;

function formatDebugValue(value) {
    if (typeof value === "bigint") {
        return `${value.toString()}n`;
    }
    return JSON.stringify(value);
}

function parsePositiveInteger(value, fieldName) {
    let parsed;

    if (typeof value === "bigint") {
        parsed = value;
    } else if (typeof value === "string" && /^[0-9]+$/.test(value)) {
        parsed = BigInt(value);
    } else {
        console.error("[validator]", {
            fieldName,
            typeofValue: typeof value,
            raw: formatDebugValue(value),
            stack: new Error().stack,
        });
        throw new TypeError(`${fieldName} must be a positive integer string or bigint`);
    }

    if (parsed <= 0n) {
        throw new RangeError(`${fieldName} must be greater than zero`);
    }

    return parsed;
}

function parseNonNegativeInteger(value, fieldName) {
    if (typeof value === "bigint") {
        if (value < 0n) {
            throw new RangeError(`${fieldName} must be non-negative`);
        }
        return value;
    }

    if (typeof value !== "string" || !/^[0-9]+$/.test(value)) {
        throw new TypeError(`${fieldName} must be a non-negative integer string`);
    }

    return BigInt(value);
}

function validateExchangeRate(exchangeRate) {
    if (
        exchangeRate < MIN_EXCHANGE_RATE ||
        exchangeRate > MAX_EXCHANGE_RATE
    ) {
        throw new RangeError("Exchange rate out of bounds");
    }
}

export function calculateOnRampQuote(pkrAmount, exchangeRate) {
    const pkr = parsePositiveInteger(pkrAmount, "pkrAmount");
    const rate = parsePositiveInteger(exchangeRate, "exchangeRate");

    validateExchangeRate(rate);

    const usdcAmount = (pkr * PRECISION) / rate;

    if (usdcAmount < MIN_USDC_AMOUNT) {
        throw new RangeError("Minimum USDC amount is 5 USDC");
    }

    return {
        pkrAmount: pkr,
        usdcAmount
    };
}

export function calculateOffRampQuote(usdcAmount, exchangeRate, feeRate) {
    const usdc = parsePositiveInteger(usdcAmount, "usdcAmount");
    const rate = parsePositiveInteger(exchangeRate, "exchangeRate");
    const fee = parseNonNegativeInteger(feeRate, "feeRate");

    validateExchangeRate(rate);

    if (usdc < MIN_USDC_AMOUNT) {
        throw new RangeError("Minimum USDC amount is 5 USDC");
    }

    if (fee > MAX_FEE_RATE) {
        throw new RangeError("Fee rate exceeds maximum allowed fee");
    }

    const calculatedFee = (usdc * fee) / BASIS_POINTS;

    const netUsdcAmount = usdc - calculatedFee;

    const pkrAmount = (netUsdcAmount * rate) / PRECISION;

    return {
        usdcAmount: usdc,
        fee: calculatedFee,
        netUsdcAmount,
        pkrAmount
    };
}
