const MAX_RATE_AGE = 24 * 60 * 60; 

export function validateQuotePreviewState(state, rampType, calculatedQuote) {
    if (state.isPaused) {
        throw new Error("Contract is paused, try again later");
    }

    const now = BigInt(Math.floor(Date.now() / 1000));

    if (state.rateUpdatedAt > now) {
        throw new Error("Oracle timestamp is in the future");
    }

    if (now - state.rateUpdatedAt > BigInt(MAX_RATE_AGE)) {
        throw new Error("Oracle rate is stale");
    }

    if (rampType === "ON_RAMP") {
        if (state.reservedLiquidity > state.totalLiquidity) {
            throw new Error("Invalid liquidity state");
        }

        const availableLiquidity =
            state.totalLiquidity - state.reservedLiquidity;

        if (calculatedQuote.usdcAmount > availableLiquidity) {
            throw new Error("Insufficient liquidity");
        }
    }
}
