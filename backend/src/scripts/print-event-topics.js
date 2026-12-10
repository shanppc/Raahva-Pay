import { Interface } from "ethers";
import raahvaPayAbi from "../abi/RaahvaPay.json" with { type: "json" };

const iface = new Interface(raahvaPayAbi);

const eventNames = [
    "QuoteCreated",
    "QuoteFunded",
    "BankProofSumbitted",
    "LiquiditySupplied",
    "OnRampSettled",
    "OffRampSettled",
    "RefundIssued",
    "FeeWithdrawn",
    "OperatorChanged",
    "FeeRateChanged",
    "QuoteGotExpired",
    "OnRampSettlementExtended",
    "OracleChanged",
];

const topics = eventNames.map((name) => {
    const event = iface.getEvent(name);

    if (!event) {
        throw new Error(`Event not found in ABI: ${name}`);
    }

    return {
        eventName: name,
        signature: event.format("sighash"),
        topicHash: event.topicHash,
    };
});

console.log(JSON.stringify(topics, null, 2));
