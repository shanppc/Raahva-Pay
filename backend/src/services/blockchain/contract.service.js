import { raahvaPayContract } from "../../config/contracts.js";
import { rateOracleContract } from "../../config/contracts.js";

const STATUS_MAP = {
  0: "QuoteCreated",
  1: "Funded",
  2: "ProofSubmitted",
  3: "Settled",
  4: "Refunded",
  5: "Expired",
};

const RAMP_TYPE_MAP = {
  0: "OnRamp",
  1: "OffRamp",
};

export async function getQuote(quoteId, blockNumber) {
  const result = await raahvaPayContract.quotes(quoteId, {
    blockTag: number(blockNumber)
  });

if (result.usdcAmount === 0n) {
    throw new Error("Quote not available");
}

  const statusCode = Number(result.status);
  const rampTypeCode = Number(result.rampType);

  return( {
    quoteId: String(quoteId),
    pkrAmount: result.pkrAmount.toString(),
    usdcAmount: result.usdcAmount.toString(),
    fee: result.fee.toString(),
    exchangeRate: result.exchangeRate.toString(),
    user: result.user,
    expireAt: Number(result.expireAt),
    settlementDeadline: Number(result.settlementDeadline),
    extensionCount: Number(result.extensionCount),
    feeRate: Number(result.feeRate),
    statusCode,
    status: STATUS_MAP[statusCode] ?? "Unknown",
    rampTypeCode,
    rampType: RAMP_TYPE_MAP[rampTypeCode] ?? "Unknown",
  });

}

export async function getLiquidity() {
    const totalLiquidity = await raahvaPayContract.totalLiquidity();

    return( totalLiquidity);
}

export async function getReservedLiquidity() {
    const reservedLiquidity = await raahvaPayContract.reservedLiquidity();

    return( reservedLiquidity);
}

export async function  getTotalCustodied() {
    const totalCustodied = await raahvaPayContract.totalCustodied();

    return( totalCustodied);
}

export async function getFeeRate() {
    const feeRate = await raahvaPayContract.feeRate();

    return( feeRate);

}

export async function isPaused() {
    const paused = await raahvaPayContract.paused();

    return( paused);
}

export async function getUsdcRate() {
  const rate = await rateOracleContract.getUsdcRate();

  return rate;
}