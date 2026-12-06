import { provider } from "../../config/blockchain.js";
import { getQuote } from "./contract.service.js";

// Convert Unix timestamp (seconds) into JavaScript Date
function toDate(timestamp) {
    return new Date(Number(timestamp) * 1000);
}

// Zero timestamp means no settlement deadline
function toNullableDate(timestamp) {
    return BigInt(timestamp) === 0n ? null : toDate(timestamp);
}

// Convert Solidity RampType enum into Prisma enum
function mapRampType(value) {
    const rampType = Number(value);

    if (rampType === 0) return "ON_RAMP";
    if (rampType === 1) return "OFF_RAMP";

    throw new Error(`Unknown ramp type: ${rampType}`);
}

// Find a ramp request using its on-chain identity
async function findRampRequest(tx, chainId, contractAddress, quoteId) {
    const rampRequest = await tx.rampRequest.findUnique({
        where: {
            chainId_contractAddress_onChainQuoteId: {
                chainId,
                contractAddress,
                onChainQuoteId: quoteId.toString()
            }
        }
    });

    if (!rampRequest) {
        throw new Error(`Ramp request not found for quote ${quoteId}`);
    }

    return rampRequest;
}

// Process QuoteCreated
async function handleQuoteCreated(event, tx, chainId, contractAddress) {
    const { quoteId, user, pkrAmount, usdcAmount, rampType } = event.args;

    // Find the authenticated user
    const customer = await tx.user.findUnique({
        where: {
            walletAddress: user.toLowerCase()
        }
    });

    if (!customer) {
        throw new Error(`User not found for wallet ${user}`);
    }


    if (!block) {
        throw new Error(`Block ${event.blockNumber} not found`);
    }

    const mappedRampType = mapRampType(rampType);

    await tx.rampRequest.upsert({
        where: {
            chainId_contractAddress_onChainQuoteId: {
                chainId,
                contractAddress,
                onChainQuoteId: quoteId.toString()
            }
        },
        update: {},
        create: {
            userId: customer.id,

            chainId,
            contractAddress,
            onChainQuoteId: quoteId.toString(),

            rampType: mappedRampType,
            status: "QUOTE_CREATED",

            pkrAmount: pkrAmount.toString(),
            usdcAmount: usdcAmount.toString(),

            fee: event.quoteData.fee.toString(),
            exchangeRate: event.quoteData.exchangeRate.toString(),
            feeRate: Number(event.quoteData.feeRate),

            extensionCount: Number(event.quoteData.extensionCount),

            expireAt: toDate(event.quoteData.expireAt),
            settlementDeadline: toNullableDate(event.quoteData.settlementDeadline),

            quotedAt: event.quotedAt
        }
    });
}

// Process QuoteFunded
async function handleQuoteFunded(event, tx, chainId, contractAddress) {
    const { quoteId } = event.args;

    await tx.rampRequest.updateMany({
        where: {
            chainId,
            contractAddress,
            onChainQuoteId: quoteId.toString(),
            status: "QUOTE_CREATED"
        },
        data: {
            status: "FUNDED"
        }
    });
}

// Process BankProofSumbitted
async function handleBankProofSubmitted(event, tx, chainId, contractAddress) {
    const { quoteId, proofHash } = event.args;

    const rampRequest = await findRampRequest(
        tx,
        chainId,
        contractAddress,
        quoteId
    );

    // This contract event comes from the OnRamp proof function
    await tx.paymentProof.upsert({
        where: {
            rampRequestId: rampRequest.id
        },
        update: {},
        create: {
            rampRequestId: rampRequest.id,
            source: "CUSTOMER",
            rampType: "ON_RAMP",
            bankTxIdHash: proofHash
        }
    });

    await tx.rampRequest.updateMany({
        where: {
            id: rampRequest.id,
            status: "QUOTE_CREATED"
        },
        data: {
            status: "PROOF_SUBMITTED"
        }
    });
}

// Process OnRampSettled and OffRampSettled
async function handleSettlement(event, tx, chainId, contractAddress) {
    const { quoteId } = event.args;

    const rampRequest = await findRampRequest(
        tx,
        chainId,
        contractAddress,
        quoteId
    );

    await tx.rampRequest.updateMany({
        where: {
            id: rampRequest.id,
            status: {
                in: ["FUNDED", "PROOF_SUBMITTED"]
            }
        },
        data: {
            status: "SETTLED"
        }
    });

    // The corresponding proof has now been consumed
    await tx.paymentProof.updateMany({
        where: {
            rampRequestId: rampRequest.id
        },
        data: {
            status: "CONSUMED"
        }
    });
}

// Process RefundIssued
async function handleRefundIssued(event, tx, chainId, contractAddress) {
    const { quoteId } = event.args;

    await findRampRequest(tx, chainId, contractAddress, quoteId);

    await tx.rampRequest.updateMany({
        where: {
            chainId,
            contractAddress,
            onChainQuoteId: quoteId.toString(),
            status: {
                in: ["QUOTE_CREATED", "FUNDED", "PROOF_SUBMITTED"]
            }
        },
        data: {
            status: "REFUNDED"
        }
    });
}

// Process QuoteGotExpired
async function handleQuoteExpired(event, tx, chainId, contractAddress) {
    const { quoteId } = event.args;

    await tx.rampRequest.updateMany({
        where: {
            chainId,
            contractAddress,
            onChainQuoteId: quoteId.toString(),
            status: "QUOTE_CREATED"
        },
        data: {
            status: "EXPIRED"
        }
    });
}

// Process OnRampSettlementExtended
async function handleSettlementExtended(event, tx, chainId, contractAddress) {
    const {
        quoteId,
        newSettlementDeadline,
        extensionCount
    } = event.args;

    await tx.rampRequest.updateMany({
        where: {
            chainId,
            contractAddress,
            onChainQuoteId: quoteId.toString(),
            status: "PROOF_SUBMITTED"
        },
        data: {
            settlementDeadline: toDate(newSettlementDeadline),
            extensionCount: Number(extensionCount)
        }
    });
}

// Main event processor
export async function processEvents(events, tx, { chainId, contractAddress }) {
    chainId = BigInt(chainId);

    for (const event of events) {
        switch (event.eventName) {
            case "QuoteCreated":
                await handleQuoteCreated(
                    event, tx, chainId, contractAddress
                );
                break;

            case "QuoteFunded":
                await handleQuoteFunded(
                    event, tx, chainId, contractAddress
                );
                break;

            case "BankProofSumbitted":
                await handleBankProofSubmitted(
                    event, tx, chainId, contractAddress
                );
                break;

            case "OnRampSettled":
            case "OffRampSettled":
                await handleSettlement(
                    event, tx, chainId, contractAddress
                );
                break;

            case "RefundIssued":
                await handleRefundIssued(
                    event, tx, chainId, contractAddress
                );
                break;

            case "QuoteGotExpired":
                await handleQuoteExpired(
                    event, tx, chainId, contractAddress
                );
                break;

            case "OnRampSettlementExtended":
                await handleSettlementExtended(
                    event, tx, chainId, contractAddress
                );
                break;

            // Financial and administrative events do not
            // update our current business database models.
            default:
                break;
        }
    }
}


export async function prepareEvents(events) {
    return Promise.all(
        events.map(async (event) => {
            if (event.eventName !== "QuoteCreated") {
                return event;
            }

            const [quote, block] = await Promise.all([
                getQuote(event.args.quoteId.toString()),
                provider.getBlock(Number(event.blockNumber))
            ]);

            if (!block) {
                throw new Error(
                    `Block ${event.blockNumber} not found`
                );
            }

            return {
                ...event,
                quoteData: quote,
                quotedAt: new Date(Number(block.timestamp) * 1000)
            };
        })
    );
}

