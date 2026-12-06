import { raahvaPayContract } from "../../config/contracts.js";

export async function getHistoricalEvents(fromBlock, toBlock) {
    const eventFragments = raahvaPayContract.interface.fragments.filter(
        (fragment) => fragment.type === "event"
    );

    const allEvents = [];

    // Retrieve each event type
    for (const fragment of eventFragments) {
        const filter = raahvaPayContract.filters[fragment.name]();

        const events = await raahvaPayContract.queryFilter(
            filter,
            fromBlock,
            toBlock
        );

        // Convert EventLog objects into clean objects
        const formattedEvents = events.map((event) => {
            const args = Object.fromEntries(
                fragment.inputs.map((input, index) => [
                    input.name || `arg${index}`,
                    event.args[index]
                ])
            );

            return {
                eventName: fragment.name,
                args,

                blockNumber: BigInt(event.blockNumber),
                blockHash: event.blockHash,
                transactionHash: event.transactionHash,
                logIndex: event.index
            };
        });

        allEvents.push(...formattedEvents);
    }

    // Ensure chronological processing
    allEvents.sort((a, b) => {
        if (a.blockNumber !== b.blockNumber) {
            return a.blockNumber < b.blockNumber ? -1 : 1;
        }

        return a.logIndex - b.logIndex;
    });

    return allEvents;
}


// Subscribe to new QuoteCreated events
export function listenToQuoteCreated(callback) {
    const filter = raahvaPayContract.filters.QuoteCreated();

    const listener = (...args) => {
        const event = args[args.length - 1];

        const eventData = {
            quoteId: event.args[0],
            user: event.args[1],
            pkrAmount: event.args[2],
            usdcAmount: event.args[3],
            rampType: Number(event.args[4]),

            blockNumber: BigInt(event.blockNumber),
            blockHash: event.blockHash,
            transactionHash: event.transactionHash,
            logIndex: event.index
        };

        callback(eventData);
    };

    raahvaPayContract.on(filter, listener);

    // Return a cleanup function to stop listening
    return async () => {
        await raahvaPayContract.off(filter, listener);
    };
}

const events = await getHistoricalEvents(
    75931658,
    75931659
);

console.dir(events, { depth: null });