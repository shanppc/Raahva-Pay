import { env } from "../config/env.js";
import decodeEvent  from "../services/blockchain/event-decoder.service.js";
import {prisma} from "../config/database.js";
import { enqueue } from "../services/blockchain/event-queue.service.js";

export async function receiveAlchemyWebhook(req, res, next) {
    try {
        const payload = JSON.parse(req.body.toString("utf8"));

        if (payload?.event?.network !== "ARC_TESTNET") {
            throw new Error("invalid network");
        }

        const block = payload?.event?.data?.block;

        if (
            !block ||
            typeof block !== "object" ||
            block.number === undefined ||
            block.number === null ||
            typeof block.hash !== "string" ||
            !block.hash.trim() ||
            !Array.isArray(block.logs)
        ) {
            throw new Error("invalid block payload");
        }

        const blockNumber = BigInt(block.number);
        const blockHash = block.hash;
        const targetAddress = env.RAAHVA_PAY_ADDRESS.toLowerCase();

        const matchingLogs = block.logs.filter(
          (log) =>
            typeof log?.account?.address === "string" &&
            log.account.address.toLowerCase() === targetAddress
        );

        if (matchingLogs.length === 0) {
            return res.status(200).json({
                status: "success",
                matchedLogsCount: 0,
                skippedUnknownCount: 0,
                insertedCount: 0,
                blockNumber: blockNumber.toString(),
                blockHash,
            });
        }

        let skippedUnknownCount = 0;
        const eventsToCreate = [];

        for (const log of matchingLogs) {

            if(typeof log.transaction?.hash !== "string" ||
                !/^0x[a-fA-F0-9]{64}$/.test(log.transaction.hash) ||
                !Number.isSafeInteger(log.index) ||
                log.index < 0 ||
                !Array.isArray(log.topics) ||
                typeof log.data !== "string"
            ){
                throw new Error("Invalid blockchain log");
            }

            const decodedEvent = decodeEvent(log);

            if (!decodedEvent || !decodedEvent.eventName) {
                skippedUnknownCount += 1;
                continue;
            }

            eventsToCreate.push({
                chainId: BigInt(env.ARC_CHAIN_ID),
                contractAddress: log.account.address.toLowerCase(),
                transactionHash: log.transaction.hash,
                logIndex: log.index,
                blockNumber,
                blockHash,
                eventName: decodedEvent.eventName,
                eventData: decodedEvent.eventData,
            });
        }

        const insertedEvents =
            eventsToCreate.length > 0
            ? await prisma.blockchainEvent.createManyAndReturn({
                data: eventsToCreate,
                skipDuplicates: true,
                select: {
                id: true
              }
            }):[];

        for (const event of insertedEvents) {
            enqueue(event.id);
        }

        return res.status(200).json({
            status: "success",
            matchedLogsCount: matchingLogs.length,
            skippedUnknownCount,
            insertedCount: insertedEvents.length,
            blockNumber: blockNumber.toString(),
            blockHash,
        });
    } catch (error) {
        return next(error);
    }
}