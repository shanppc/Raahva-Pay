import { prisma } from "../../config/database.js";
import { enqueue } from "./event-queue.service.js";

const MAX_EVENT_ATTEMPTS = 5;
const STALE_PROCESSING_TIME = 5 * 60 * 1000;

export async function recoverEvents({ recoverStale = false } = {}) {
  const now = new Date();
  const staleBefore = new Date(now.getTime() - STALE_PROCESSING_TIME);

  const recoveredEvents = [];

  // 1. Recover eligible PENDING events
  const pendingEvents = await prisma.blockchainEvent.findMany({
    where: {
      status: "PENDING",
      attempts: { lt: MAX_EVENT_ATTEMPTS },
    },
    select: { id: true, receivedAt: true },
  });

  recoveredEvents.push(...pendingEvents);

  // 2. Recover stale PROCESSING events only during startup
  if (recoverStale) {
    const staleEvents = await prisma.blockchainEvent.findMany({
      where: {
        status: "PROCESSING",
        OR: [
          { processingStartedAt: null },
          { processingStartedAt: { lte: staleBefore } },
        ],
      },
      select: {
        id: true,
        receivedAt: true,
        attempts: true,
      },
    });

    for (const event of staleEvents) {
      const nextAttempt = event.attempts + 1;
      const terminal = nextAttempt >= MAX_EVENT_ATTEMPTS;

      const result = await prisma.blockchainEvent.updateMany({
        where: {
          id: event.id,
          status: "PROCESSING",
          attempts: event.attempts,
          OR: [
            { processingStartedAt: null },
            { processingStartedAt: { lte: staleBefore } },
          ],
        },
        data: {
          status: terminal ? "FAILED" : "PENDING",
          attempts: nextAttempt,
          processingStartedAt: null,
          nextRetryAt: null,
          lastError: terminal
            ? "Maximum attempts reached after stale processing recovery"
            : "Recovered after stale processing interruption",
        },
      });

      if (result.count === 1 && !terminal) {
        recoveredEvents.push(event);
      }
    }
  }

  // 3. Recover FAILED events whose retry time has arrived
  const failedEvents = await prisma.blockchainEvent.findMany({
    where: {
      status: "FAILED",
      attempts: { lt: MAX_EVENT_ATTEMPTS },
      nextRetryAt: { lte: now },
    },
    select: { id: true, receivedAt: true },
  });

  recoveredEvents.push(...failedEvents);

  // 4. Queue in original arrival order
  recoveredEvents.sort(
    (a, b) => a.receivedAt.getTime() - b.receivedAt.getTime(),
  );

  let queuedCount = 0;

  for (const event of recoveredEvents) {
    if (enqueue(event.id)) {
      queuedCount++;
    }
  }

  console.log(
    `Event recovery: ${pendingEvents.length} pending, ` +
      `${failedEvents.length} retry-eligible, ` +
      `${queuedCount} newly queued.`,
  );

  return queuedCount;
}
