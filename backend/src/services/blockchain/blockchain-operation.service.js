import { Wallet, keccak256 } from "ethers";
import { prisma } from "../../config/database.js";
import { env } from "../../config/env.js";
import { provider } from "../../config/blockchain.js";
import { raahvaPayContract } from "../../config/contracts.js";

const operatorWallet = new Wallet(env.OPERATOR_PRIVATE_KEY, provider);

// Serializes transaction submissions within this process.
let submissionQueue = Promise.resolve();

function serializeSubmission(callback) {
  const current = submissionQueue.then(callback);
  submissionQueue = current.catch(() => {});
  return current;
}

export async function submitOffRampSettlement({
  rampRequestId,
  quoteId,
  bankTxIdHash,
  signature,
}) {
  return serializeSubmission(async () => {
    const chainId = BigInt(env.ARC_CHAIN_ID);
    const contractAddress = await raahvaPayContract.getAddress();

    const idempotencyKey = `OFFRAMP_SETTLEMENT:${chainId}:${contractAddress.toLowerCase()}:${quoteId}`;

    // 1. Create persistent operation.
    const operation = await prisma.blockchainOperation.upsert({
      where: { idempotencyKey },
      create: {
        rampRequestId,
        type: "SETTLE_OFF_RAMP",
        status: "PENDING",
        chainId,
        contractAddress: contractAddress.toLowerCase(),
        idempotencyKey,
        toAddress: contractAddress.toLowerCase(),
        fromAddress: operatorWallet.address.toLowerCase(),
      },
      update: {},
    });

    if (operation.status === "CONFIRMED") {
      return {
        quoteId,
        transactionHash: operation.txHash,
        blockNumber: Number(operation.blockNumber),
        status: "CONFIRMED",
      };
    }

    if (operation.status === "FAILED") {
      throw new Error("Off-Ramp settlement previously failed");
    }

    if (operation.txHash || operation.rawTransaction) {
      throw new Error("Existing blockchain operation requires reconciliation");
    }

    // 2. Encode contract call.
    const transactionRequest =
      await raahvaPayContract.settleOffRampQuote.populateTransaction(
        quoteId,
        bankTxIdHash,
        signature,
      );

    // 3. Allocate nonce and prepare transaction.
    const nonce = await provider.getTransactionCount(
      operatorWallet.address,
      "pending",
    );

    const feeData = await provider.getFeeData();

    const transaction = {
      ...transactionRequest,
      chainId,
      nonce,
      gasLimit: await provider.estimateGas({
        ...transactionRequest,
        from: operatorWallet.address,
      }),
      ...(feeData.maxFeePerGas && feeData.maxPriorityFeePerGas
        ? {
            maxFeePerGas: feeData.maxFeePerGas,
            maxPriorityFeePerGas: feeData.maxPriorityFeePerGas,
          }
        : { gasPrice: feeData.gasPrice }),
    };

    // 4. Sign locally.
    const rawTransaction = await operatorWallet.signTransaction(transaction);

    const txHash = keccak256(rawTransaction);

    // 5. Persist BEFORE broadcasting.
    await prisma.blockchainOperation.update({
      where: { id: operation.id },
      data: {
        nonce: BigInt(nonce),
        rawTransaction,
        txHash,
        status: "SUBMITTED",
        submittedAt: new Date(),
      },
    });

    // 6. Broadcast the exact signed transaction.
    try {
      const response = await provider.broadcastTransaction(rawTransaction);

      if (response.hash.toLowerCase() !== txHash.toLowerCase()) {
        throw new Error("Broadcast transaction hash mismatch");
      }

      return {
        quoteId,
        transactionHash: txHash,
        status: "SUBMITTED",
      };
    } catch (error) {
      // Keep SUBMITTED: the transaction may already be on-chain.
      console.error("Off-Ramp transaction broadcast uncertain:", error);

      return {
        quoteId,
        transactionHash: txHash,
        status: "SUBMITTED",
        reconciliationRequired: true,
      };
    }
  });
}
