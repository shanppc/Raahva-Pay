import { syncHistoricalEvents } from "../services/blockchain/sync.service.js";
import { env } from "../config/env.js";

async function main() {
    const result = await syncHistoricalEvents({
        chainId: BigInt(env.ARC_CHAIN_ID),
        checkpointContractAddress: env.RAAHVA_PAY_ADDRESS
    });

    console.log("Synchronization result:", result);
}

main()
    .catch(console.error)
    .finally(async () => {
        const { prisma } = await import("../config/database.js");
        await prisma.$disconnect();
    });