import { env } from "../../config/env.js";
import { syncHistoricalEvents } from "./sync.service.js";

const POLL_INTERVAL = 10_000; // 10 seconds
const MAX_BATCHES = 5;

let isPolling = false;

export function startBlockchainPolling() {
    console.log("Starting Arc blockchain polling...");

    const poll = async () => {
        if (isPolling) return;

        isPolling = true;

        try {
            const result = await syncHistoricalEvents({
                chainId: BigInt(env.ARC_CHAIN_ID),
                checkpointContractAddress: env.RAAHVA_PAY_ADDRESS,
                maxBatches: MAX_BATCHES
            });

            if (result.processedEvents > 0) {
                console.log(
                    `Blockchain sync processed ${result.processedEvents} events`
                );
            }
        } catch (error) {
            console.error("Blockchain polling failed:", error.message);
        } finally {
            isPolling = false;
        }
    };

    // Run immediately, then every 10 seconds
    poll();

    const interval = setInterval(poll, POLL_INTERVAL);

    return () => {
        clearInterval(interval);
        console.log("Blockchain polling stopped.");
    };
}
