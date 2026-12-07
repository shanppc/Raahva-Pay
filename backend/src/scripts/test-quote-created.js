import { prisma } from "../config/database.js";
import { env } from "../config/env.js";

import { getHistoricalEvents } from "../services/blockchain/event-listener.service.js";

import {
    prepareEvents,
    processEvents
} from "../services/blockchain/event-processor.service.js";

async function main() {
    const chainId = BigInt(env.ARC_CHAIN_ID);
    const contractAddress = env.RAAHVA_PAY_ADDRESS;

    // Retrieve events from the exact block
    const events = await getHistoricalEvents(
        75931658n,
        75931658n
    );

    // Select our known QuoteCreated event
    const quoteEvents = events.filter(
        (event) =>
            event.eventName === "QuoteCreated" &&
            event.args.quoteId.toString() === "0"
    );

    if (quoteEvents.length !== 1) {
        throw new Error(
            `Expected one QuoteCreated event, found ${quoteEvents.length}`
        );
    }

    // Prepare quote data and block timestamp
    const preparedEvents = await prepareEvents(quoteEvents);

    // Process the event inside a database transaction
    await prisma.$transaction(async (tx) => {
        await processEvents(preparedEvents, tx, {
            chainId,
            contractAddress
        });
    });

    // Verify the resulting database record
    const rampRequest = await prisma.rampRequest.findUnique({
        where: {
            chainId_contractAddress_onChainQuoteId: {
                chainId,
                contractAddress,
                onChainQuoteId: "0"
            }
        }
    });

    console.log("Created RampRequest:", rampRequest);
}

main()
    .catch(console.error)
    .finally(async () => {
        await prisma.$disconnect();
    });