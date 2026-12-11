import { Interface } from "ethers";
import raahvaPayAbi from "../../abi/RaahvaPay.json" with { type: "json" };

const iface = new Interface(raahvaPayAbi);


function formatArgValue(value) {
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (Array.isArray(value)) {
    return value.map(formatArgValue);
  }
  return value;
}

export default function decodeEvent(rawLog) {
  if (!rawLog || typeof rawLog !== "object") {
    throw new Error("Invalid log: expected an object with { topics, data }");
  }

  if (!Array.isArray(rawLog.topics) || rawLog.topics.length === 0) {
    throw new Error("Invalid log: 'topics' must be a non-empty array");
  }

  if (typeof rawLog.data !== "string" || !rawLog.data.startsWith("0x")) {
    throw new Error("Invalid log: 'data' must be a 0x-prefixed hex string");
  }

  try {
    const parsedLog = iface.parseLog({
      topics: rawLog.topics,
      data: rawLog.data,
    });

    // Null means the log does not match an event in our ABI.
    if (!parsedLog) {
      return null;
    }

    const eventData = {};
    parsedLog.fragment.inputs.forEach((input, index) => {
      const paramName = input.name || `arg${index}`;
      eventData[paramName] = formatArgValue(parsedLog.args[index]);
    });

    return{
      eventName: parsedLog.name,
      eventData,
    };
  } catch (error) {
    throw new Error(`Failed to decode blockchain log: ${error.message}`);
  }
}

// for testing
/*const sampleLog = {
  topics: [
    "0xa74d8858f979f60ac0287afa2d288438cb6863a2f46e6a2c1f70c9c311e163cc"
  ],
  data: "0x0000000000000000000000000000000000000000000000000000000000000001",
};

decodeEvent(sampleLog); */