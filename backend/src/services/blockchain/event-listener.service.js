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
