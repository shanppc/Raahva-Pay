import { prisma } from "../../config/database.js";
import { enqueue } from "./event-queue.service.js";

const STALE_PROCESSING_TIME = 5 * 60 * 1000; // 5 minutes

export async function recoverEvents() {
    const now = new Date();
    const staleBefore = new Date(now.getTime() - STALE_PROCESSING_TIME);

    const recoveredEvents = [];

    // 1. Recover PENDING events
    const pendingEvents = await prisma.blockchainEvent.findMany({
        where: {
            status: "PENDING"
        },
        select: {
            id: true,
            receivedAt: true
        }
    });

    recoveredEvents.push(...pendingEvents);

    // 2. Find stale PROCESSING events
    const staleEvents = await prisma.blockchainEvent.findMany({
        where: {
            status: "PROCESSING",
            OR: [
                { processingStartedAt: null },
                { processingStartedAt: { lte: staleBefore } }
            ]
        },
        select: {
            id: true,
            receivedAt: true
        }
    });

    // Reclaim each event only if it is still stale and PROCESSING
    for (const event of staleEvents) {
        const result = await prisma.blockchainEvent.updateMany({
            where: {
                id: event.id,
                status: "PROCESSING",
                OR: [
                    { processingStartedAt: null },
                    { processingStartedAt: { lte: staleBefore } }
                ]
            },
            data: {
                status: "PENDING",
                processingStartedAt: null
            }
        });

        // Another process may have changed its status already.
        if (result.count === 1) {
            recoveredEvents.push(event);
        }
    }

    
    // 3. Recover FAILED events whose retry time has arrived
    const failedEvents = await prisma.blockchainEvent.findMany({
        where: {
            status: "FAILED",
            OR: [
                { nextRetryAt: null },
                { nextRetryAt: { lte: now } }
            ]
        },
        select: {
            id: true,
            receivedAt: true
        }
    });


    recoveredEvents.push(...failedEvents);

    // Process recovered events in their original arrival order
    recoveredEvents.sort(
        (a, b) => a.receivedAt.getTime() - b.receivedAt.getTime()
    );

    for (const event of recoveredEvents) {
        enqueue(event.id);
    }

    console.log(
        `Event recovery complete: ${pendingEvents.length} pending, ` +
        `${staleEvents.length} stale candidates, ` +
        `${failedEvents.length} retry-eligible, ` +
        `${recoveredEvents.length} queued.`
    );

    return recoveredEvents.length;
}
