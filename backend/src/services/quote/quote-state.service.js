import {
    isPaused,
    getFeeRate,
    getLiquidity,
    getReservedLiquidity,
    getUsdcRate,
} from "../blockchain/contract.service.js";

export async function getQuotePreviewState() {
    const [
        paused,
        feeRate,
        totalLiquidity,
        reservedLiquidity,
        oracleRate
      ] = await Promise.all([
        isPaused(),
        getFeeRate(),
        getLiquidity(),
        getReservedLiquidity(),
        getUsdcRate()
      ]);

    const state = {
        isPaused: paused,
        exchangeRate: oracleRate.lastExchangeRate,
        rateUpdatedAt: oracleRate.lastUpdatedAt,
        feeRate,
        totalLiquidity,
        reservedLiquidity
      };

    return state;
}
