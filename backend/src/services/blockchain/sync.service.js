import { prisma } from "../../config/database.js";
import { provider } from "../../config/blockchain.js";
import { getHistoricalEvents } from "./event-listener.service.js";
import {
    prepareEvents,
    processEvents
} from "./event-processor.service.js";

// Initial configuration
const CONFIRMATION_DEPTH = 5n;
const BLOCK_BATCH_SIZE = 1000n;

// Initialize synchronization checkpoint
export async function syncInit(chainId, contractAddress) {
    return await prisma.blockchainSyncState.upsert({
        where: {
            chainId_contractAddress: {
                chainId: BigInt(chainId),
                contractAddress
            }
        },
        update: {},
        create: {
            chainId: BigInt(chainId),
            contractAddress,
            nextBlockToProcess: 75592025n,
            lastProcessedBlockHash: null
        }
    });
}


// Recover and synchronize historical events
export async function syncHistoricalEvents({
    chainId,
    contractAddress,
    processEvents
}) {
    if (typeof processEvents !== "function") {
        throw new Error("An event processing function is required");
    }

    const checkpoint = await prisma.blockchainSyncState.findUnique({
        where: {
            chainId_contractAddress: {
                chainId: BigInt(chainId),
                contractAddress
            }
        }
    });

    if (!checkpoint) {
        throw new Error("Blockchain checkpoint not initialized");
    }

    // Check whether the last processed block is still canonical
    if (checkpoint.lastProcessedBlockHash !== null) {
        const previousBlock = await provider.getBlock(
            Number(checkpoint.nextBlockToProcess - 1n)
        );

        if (
            !previousBlock ||
            previousBlock.hash !== checkpoint.lastProcessedBlockHash
        ) {
            throw new Error(
                "Checkpoint block hash mismatch. Possible blockchain reorganization."
            );
        }
    }

    // Get the latest block and leave a confirmation buffer
    const latestBlock = BigInt(await provider.getBlockNumber());

    if (latestBlock <= CONFIRMATION_DEPTH) {
        return { processedEvents: 0, message: "Waiting for more blocks" };
    }

    const safeHead = latestBlock - CONFIRMATION_DEPTH;

    let fromBlock = checkpoint.nextBlockToProcess;
    let processedEvents = 0;

    // Recover events in batches
    while (fromBlock <= safeHead) {

        const proposedEndBlock = fromBlock + BLOCK_BATCH_SIZE - 1n;

        const toBlock =
            proposedEndBlock > safeHead
                ? safeHead
                : proposedEndBlock;

        // Retrieve events from Arc
        const events = await getHistoricalEvents(
            fromBlock,
            toBlock
        );

        // Get the canonical hash of the final block
        const finalBlock = await provider.getBlock(Number(toBlock));

        if (!finalBlock || !finalBlock.hash) {
            throw new Error("Unable to retrieve synchronization block hash");
        }

        // Prepare blockchain data before opening DB transaction
        const preparedEvents = await prepareEvents(events);

        // Update business records and checkpoint atomically
        await prisma.$transaction(async (tx) => {

        await processEvents(preparedEvents, tx, {
            chainId: BigInt(chainId),
            contractAddress
        });

            await tx.blockchainSyncState.update({
                where: {
                    chainId_contractAddress: {
                        chainId: BigInt(chainId),
                        contractAddress
                    }
                },
                data: {
                    nextBlockToProcess: toBlock + 1n,
                    lastProcessedBlockHash: finalBlock.hash
                }
            });
        });

        processedEvents += events.length;

        console.log(
            `Processed blocks ${fromBlock} - ${toBlock}`
        );

        fromBlock = toBlock + 1n;
    }

    return {
        processedEvents,
        nextBlockToProcess: fromBlock
    };
}