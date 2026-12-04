import { JsonRpcProvider, Network } from "ethers";
import { env } from "./env.js";

const arcNetwork = Network.from({
    name: "arc-testnet",
    chainId: Number(env.ARC_CHAIN_ID || 5042002),
});

export const provider = new JsonRpcProvider(env.ARC_RPC_URL, arcNetwork, {
    staticNetwork: arcNetwork,
});

export async function verifyBlockchainConnection(expectedChainId = env.ARC_CHAIN_ID) {
    const chainId = BigInt(await provider.send("eth_chainId", []));

    if (chainId !== BigInt(expectedChainId)) {
        throw new Error("Connected to an unexpected blockchain network");
    }

    return chainId;
}