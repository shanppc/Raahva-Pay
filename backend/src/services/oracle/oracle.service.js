import {rateOracleContract} from "../../config/contracts.js"

const MAX_RATE_AGE = 24 * 60 * 60;
const RATE_PRECISION = 1e8;

export async function getCurrentRate() {
    const result = await rateOracleContract.getUsdcRate();
    const rate = result.lastExchangeRate;
    const lastUpdatedAt = result.lastUpdatedAt;

    if(rate === 0n || lastUpdatedAt ===0n ) {
        throw new Error("Oracle rate or timestamp is zero");
    }
    

    const now = BigInt(Math.floor(Date.now() / 1000));
    if(lastUpdatedAt > now) {
        throw new Error("future timestamp");
    }

    if( now - lastUpdatedAt > BigInt(MAX_RATE_AGE) ) {
        throw new Error("stale Rate");
    }

    return{rate, lastUpdatedAt};

}
