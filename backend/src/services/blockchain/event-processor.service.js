import { provider } from "../../config/blockchain.js";
import { getQuote } from "./contract.service.js";

export const OUTCOME = Object.freeze({
    PROCESSED: "PROCESSED",
    ALREADY_APPLIED: "ALREADY_APPLIED",
    AUDIT_ONLY: "AUDIT_ONLY"
});

const processed = () => ({ outcome: OUTCOME.PROCESSED });
const alreadyApplied = () => ({ outcome: OUTCOME.ALREADY_APPLIED });
const auditOnly = () => ({ outcome: OUTCOME.AUDIT_ONLY });

// Convert Unix timestamp (seconds) into JavaScript Date
function toDate(timestamp) {
    return new Date(Number(timestamp) * 1000);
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

async function transitionStatus(tx, rampRequest, fromStatuses, toStatus) {
    const result = await tx.rampRequest.updateMany({
        where: {
            id: rampRequest.id,
            status: { in: fromStatuses }
        },
        data: { status: toStatus }
    });

    if (result.count === 1) {
        return processed();
    }

    if (rampRequest.status === toStatus) {
        return alreadyApplied();
    }

    throw new Error(
        `Unexpected status ${rampRequest.status} for quote ${rampRequest.onChainQuoteId}: ` +
        `expected ${fromStatuses.join(" or ")} to move to ${toStatus}`
    );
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

            extensionCount: 0,

            expireAt: toDate(event.quoteData.expireAt),
            settlementDeadline: null,

            quotedAt: event.quotedAt
        }
    });

    return processed();
}

// Process QuoteFunded
async function handleQuoteFunded(event, tx, chainId, contractAddress) {
    const { quoteId, settlementDeadline} = event.args;

    const rampRequest = await findRampRequest(tx, chainId, contractAddress, quoteId);

    await tx.rampRequest.update({
        where: {
            chainId_contractAddress_onChainQuoteId: {
                chainId,
                contractAddress,
                onChainQuoteId: quoteId.toString()
            }
        },
        data: {
            settlementDeadline: toDate(settlementDeadline)
        }
    });

    if (rampRequest.rampType !== "OFF_RAMP") {
        throw new Error(`QuoteFunded received for non off-ramp quote ${quoteId}`);
    }

    return transitionStatus(tx, rampRequest, ["QUOTE_CREATED"], "FUNDED");
}

// Process BankProofSumbitted
async function handleBankProofSubmitted(event, tx, chainId, contractAddress) {
    const { quoteId, proofHash, settlementDeadline } = event.args;

    const rampRequest = await findRampRequest(tx, chainId, contractAddress, quoteId);

    if (rampRequest.rampType !== "ON_RAMP") {
        throw new Error(
            `BankProofSumbitted received for non on-ramp quote ${quoteId}`
        );
    }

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

    await tx.rampRequest.update({
        where: {
            chainId_contractAddress_onChainQuoteId: {
                chainId,
                contractAddress,
                onChainQuoteId: quoteId.toString()
            }
        },
        data: {
            settlementDeadline: toDate(settlementDeadline)
        }
    });

    return transitionStatus(tx, rampRequest, ["QUOTE_CREATED"], "PROOF_SUBMITTED");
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

    const isOnRamp = event.eventName === "OnRampSettled";

    const expectedRampType = isOnRamp ? "ON_RAMP" : "OFF_RAMP";
    const expectedStatus = isOnRamp ? "PROOF_SUBMITTED" : "FUNDED";

    // Verify the event matches the quote's ramp type
    if (rampRequest.rampType !== expectedRampType) {
        throw new Error(
            `${event.eventName} received for ${rampRequest.rampType} quote ${quoteId}`
        );
    }

    const result = await transitionStatus(
        tx,
        rampRequest,
        [expectedStatus],
        "SETTLED"
    );

    // Consume payment proof only for on-ramp settlement
    if (isOnRamp) {
        await tx.paymentProof.updateMany({
            where: {
                rampRequestId: rampRequest.id
            },
            data: {
                status: "CONSUMED"
            }
        });
    }

    return result;
}

// Process RefundIssued
async function handleRefundIssued(event, tx, chainId, contractAddress) {
    const { quoteId } = event.args;

    const rampRequest = await findRampRequest(tx, chainId, contractAddress, quoteId);

    return transitionStatus(
        tx,
        rampRequest,
        ["QUOTE_CREATED", "FUNDED", "PROOF_SUBMITTED"],
        "REFUNDED"
    );
}

// Process QuoteGotExpired
async function handleQuoteExpired(event, tx, chainId, contractAddress) {
    const { quoteId } = event.args;

    const rampRequest = await findRampRequest(tx, chainId, contractAddress, quoteId);

    return transitionStatus(tx, rampRequest, ["QUOTE_CREATED"], "EXPIRED");
}

// Process OnRampSettlementExtended
async function handleSettlementExtended(event, tx, chainId, contractAddress) {
    const { quoteId, newSettlementDeadline, extensionCount } = event.args;

    const nextCount = Number(extensionCount);
    const nextDeadline = toDate(newSettlementDeadline);

    const req = await findRampRequest(tx, chainId, contractAddress, quoteId);

    if (req.status !== "PROOF_SUBMITTED") {
        throw new Error(
            `Unexpected status ${req.status} for quote ${quoteId}`
        );
    }

    const currCount = req.extensionCount ?? 0;

    const sameDeadline =
        req.settlementDeadline?.getTime() === nextDeadline.getTime();

    // Detect an already-applied event replay
    if (nextCount === currCount && sameDeadline) {
        return alreadyApplied();
    }

    // Every new extension must increment the count by exactly one
    if (nextCount !== currCount + 1) {
        throw new Error(
            `Unexpected extensionCount ${nextCount} for quote ${quoteId}`
        );
    }

    const { count } = await tx.rampRequest.updateMany({
        where: {
            id: req.id,
            status: "PROOF_SUBMITTED",
            extensionCount: currCount
        },
        data: {
            settlementDeadline: nextDeadline,
            extensionCount: nextCount
        }
    });

    if (count === 1) {
        return processed();
    }

    // Check whether another worker applied this exact extension
    const latest = await tx.rampRequest.findUnique({
        where: { id: req.id }
    });

    if (
        latest?.status === "PROOF_SUBMITTED" &&
        latest.extensionCount === nextCount &&
        latest.settlementDeadline?.getTime() === nextDeadline.getTime()
    ) {
        return alreadyApplied();
    }

    throw new Error(`Concurrent conflict for quote ${quoteId}`);
}

const HANDLERS = {
    QuoteCreated: handleQuoteCreated,
    QuoteFunded: handleQuoteFunded,
    BankProofSumbitted: handleBankProofSubmitted,
    OnRampSettled: handleSettlement,
    OffRampSettled: handleSettlement,
    RefundIssued: handleRefundIssued,
    QuoteGotExpired: handleQuoteExpired,
    OnRampSettlementExtended: handleSettlementExtended
};

const AUDIT_ONLY = new Set([
    "LiquiditySupplied",
    "FeeWithdrawn",
    "OperatorChanged",
    "FeeRateChanged",
    "OracleChanged"
]);

export const HANDLED_EVENT_NAMES = Object.freeze(Object.keys(HANDLERS));
export const AUDIT_ONLY_EVENT_NAMES = Object.freeze([...AUDIT_ONLY]);

function compareEvents(a, b) {
    const blockDiff = Number(a.blockNumber) - Number(b.blockNumber);

    if (blockDiff !== 0) {
        return blockDiff;
    }

    return Number(a.logIndex ?? a.index ?? 0) - Number(b.logIndex ?? b.index ?? 0);
}

function describeEvent(event) {
    return (
        `"${event.eventName}" (block ${event.blockNumber}, ` +
        `tx ${event.transactionHash}, log ${event.logIndex ?? event.index})`
    );
}

export async function processEvents(events, tx, { chainId, contractAddress }) {
    chainId = BigInt(chainId);

    const ordered = [...events].sort(compareEvents);
    const results = [];

    for (const event of ordered) {
        const handler = HANDLERS[event.eventName];

        let result;

        if (handler) {
            result = await handler(event, tx, chainId, contractAddress);
        } else if (AUDIT_ONLY.has(event.eventName)) {
            result = auditOnly();
        } else {
            throw new Error(
                `Unsupported Raahva Pay event: ${describeEvent(event)}`
            );
        }

        results.push({ event, ...result });
    }

    return results;
}

export async function prepareEvents(events) {
    const blockCache = new Map();

    const getBlockCached = (blockNumber) => {
        if (!blockCache.has(blockNumber)) {
            blockCache.set(blockNumber, provider.getBlock(blockNumber));
        }
        return blockCache.get(blockNumber);
    };

    return Promise.all(
        events.map(async (event) => {
            if (event.eventName !== "QuoteCreated") {
                return event;
            }

            const [quote, block] = await Promise.all([
                getQuote(
                    event.args.quoteId.toString(),
                    event.blockNumber
                ),
                getBlockCached(Number(event.blockNumber))
            ]);

            if (!block) {
                throw new Error(
                    `Block ${event.blockNumber} not found`
                );
            }

            return {
                ...event,
                quoteData: quote,
                quotedAt: toDate(block.timestamp)
            };
        })
    );
}