import { prisma } from "../../config/database.js";

export async function syncInit(chainId, contractAddress) {
    const checkpoint = await prisma.blockchainSyncState.upsert({
        where: {
            chainId_contractAddress: {
                chainId: BigInt(chainId),
                contractAddress: contractAddress
            }
        },
        update: {},
        create: {
            chainId: BigInt(chainId),
            contractAddress: contractAddress,
            nextBlockToProcess: 75592025n,
            lastProcessedBlockHash: null
        }
    });

    return checkpoint;
}

//syncInit(5042002, "0xD11b8a5942e51b116EEe9D0333cC847976e8A563")