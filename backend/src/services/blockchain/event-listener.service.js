import { raahvaPayContract } from "../../config/contracts.js";

// Retrieve historical QuoteCreated events
export async function getHistoricalEvents(fromBlock, toBlock) {
    const events = await raahvaPayContract.queryFilter(
        raahvaPayContract.filters.QuoteCreated(),
        fromBlock,
        toBlock
    );

    // Convert ethers EventLog objects into clean JavaScript objects
    return events.map((event) => ({
        quoteId: event.args[0],
        user: event.args[1],
        pkrAmount: event.args[2],
        usdcAmount: event.args[3],
        rampType: Number(event.args[4]),

        blockNumber: BigInt(event.blockNumber),
        blockHash: event.blockHash,
        transactionHash: event.transactionHash,
        logIndex: event.index
    }));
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
