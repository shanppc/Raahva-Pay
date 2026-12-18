const USDC_PRECISION = 1e18;
const RATE_PRECISION = 1e8;
const precision = USDC_PRECISION * RATE_PRECISION;

async function calculateOnRampQuote(pkrAmount, exchangeRate) {
    const usdcAmount = (pkrAmount * precision) / exchangeRate;

    return usdcAmount;
}

async function calculateOffRampQuote(usdcAmount,  exchangeRate, feeRate) {
    const fee = (usdcAmount * feeRate) / 10000;

    const netUsdcAmount = usdcAmount - fee;

    const pkrAmount = (netUsdcAmount * exchangeRate) / precision;

    return pkrAmount;

}