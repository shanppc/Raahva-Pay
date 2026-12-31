import { initiateOffRampPayout } from "../zbl/offRampPayout.service.js";
import { createOffRampAuthorization } from "./createOffRampAuthorization.service.js";
import { settleOffRampQuote } from "./settleOffRampQuote.service.js";

export async function processOffRampSettlement(userId, quoteId) {
  const payout = await initiateOffRampPayout(userId, quoteId);

  if (payout.status !== "SUCCEEDED" || payout.verified !== true) {
    throw new Error("Bank payout verification failed");
  }

  const authorization = await createOffRampAuthorization(userId, quoteId);

  //Submit on-chain settlement //
  const settlement = await settleOffRampQuote(authorization);

  return {
    quoteId: payout.quoteId,
    bankOperationId: payout.bankOperationId,
    bankReference: payout.reference,
    payoutStatus: payout.status,
    transactionHash: settlement.transactionHash,
    blockNumber: settlement.blockNumber,
    settlementStatus: settlement.status,
  };
}
