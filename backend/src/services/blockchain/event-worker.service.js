import { prisma } from "../../config/database.js";

import {
    waitForEvent,
    complete
} from "./event-queue.service.js";

import {
    prepareEvents,
    processEvents
} from "./event-processor.service.js";


let workerRunning = false;

const BASE_RETRY_DELAY = 30_000;
const MAX_RETRY_DELAY = 15 * 60 * 1000;


// Calculate exponential retry delay
function getRetryTime(attempts) {
    const delay = Math.min(
        BASE_RETRY_DELAY * (2 ** (attempts - 1)),
        MAX_RETRY_DELAY
    );

    return new Date(Date.now() + delay);
}


// Process one blockchain event
async function processEvent(eventId) {

    // 1. Atomically claim the event
    const claim = await prisma.blockchainEvent.updateMany({
        where: {
            id: eventId,
            OR: [
                { status: "PENDING" },
                {
                    status: "FAILED",
                    OR: [
                        { nextRetryAt: null },
                        { nextRetryAt: { lte: new Date() } }
                    ]
                }
            ]
        },
        data: {
            status: "PROCESSING",
            processingStartedAt: new Date(),
            lastError: null
        }
    });

    // Event is already claimed or not eligible
    if (claim.count !== 1) {
        return;
    }

    let record;

    try {

        // 2. Fetch the claimed event from PostgreSQL
        record = await prisma.blockchainEvent.findUnique({
            where: { id: eventId }
        });

        if (!record) {
            throw new Error("Blockchain event not found");
        }

        // 3. Reconstruct the event expected by event-processor
        const event = {
            eventName: record.eventName,
            args: record.eventData,
            blockNumber: record.blockNumber
        };
        console.log("reconstruting");
        console.log(event);

        // 4. Perform external blockchain reads outside transaction
        const preparedEvents = await prepareEvents([event]);

        // 5. Process business updates and event status atomically
        await prisma.$transaction(async (tx) => {

            await processEvents(preparedEvents, tx, {
                chainId: record.chainId,
                contractAddress: record.contractAddress
            });

            await tx.blockchainEvent.update({
                where: { id: eventId },
                data: {
                    status: "PROCESSED",
                    processedAt: new Date(),
                    processingStartedAt: null,
                    nextRetryAt: null
                }
            });

        });

        console.log(`Event processed successfully: ${eventId}`);

    } catch (error) {

        // 6. Persist failure outside the rolled-back transaction
        const attempts = (record?.attempts ?? 0) + 1;

        await prisma.blockchainEvent.update({
            where: { id: eventId },
            data: {
                status: "FAILED",
                attempts,
                lastError: error instanceof Error
                    ? error.message
                    : String(error),
                nextRetryAt: getRetryTime(attempts),
                processingStartedAt: null
            }
        });

        console.error(`Event processing failed: ${eventId}`, error);
    }
}


// Main sequential worker loop
async function runWorker() {

    while (workerRunning) {

        const eventId = await waitForEvent();

        try {
            await processEvent(eventId);

        } catch (error) {
            console.error("Event worker error:", error);

        } finally {
            complete(eventId);
        }
    }
}


// Start the worker
export function startEventWorker() {

    if (workerRunning) {
        return;
    }

    workerRunning = true;

    console.log("Blockchain event worker started");

    void runWorker();
}

processEvent("cmximo3630000v8vblxgb6oio");
