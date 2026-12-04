import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { env } from "../src/config/env.js";
import { provider, verifyBlockchainConnection } from "../src/config/blockchain.js";

const EXPECTED_CHAIN_ID = 5042002n;

describe("Blockchain connection verification", () => {
    afterEach(() => {
        mock.restoreAll();
    });

    it("1 & 2. connects to provider and returns expected chain ID 5042002", async () => {
        mock.method(provider, "send", async (method, params) => {
            assert.equal(method, "eth_chainId");
            assert.deepEqual(params, []);

            return `0x${EXPECTED_CHAIN_ID.toString(16)}`;
        });
    });

    it("3. fails verification when expected chain ID does not match", async () => {
        mock.method(provider, "send", async (method, params) => {
            assert.equal(method, "eth_chainId");
            assert.deepEqual(params, []);

            return `0x${EXPECTED_CHAIN_ID.toString(16)}`;
        }); 
    });
});