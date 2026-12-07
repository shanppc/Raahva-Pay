import { listenToContractEvent } from "../services/blockchain/event-listener.service.js";

const stopListening = listenToContractEvent("QuoteCreated", (event) => {
    console.log("New contract event received:");
    console.dir(event, { depth: null });
});

console.log("Listening for QuoteCreated events...");

// Stop listening when you press Ctrl+C
process.on("SIGINT", async () => {
    await stopListening();
    console.log("Listener stopped.");
    process.exit(0);
});
