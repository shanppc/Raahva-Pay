import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import {
    raahvaPayContract,
    rateOracleContract
} from "../src/config/contracts.js";




describe("state reading test", ()=> {
    it("should return oracleAddress", async() => {
        const oracleAddress= await raahvaPayContract.oracle();
        assert.equal("0x8bff5ECDD74c3ce56e8dab09fAfFcd1afB3BDf9f", oracleAddress)
    });

    it("should return rate", async()=> {
        const result = await rateOracleContract.getUsdcRate();
        const rate = result.lastExchangeRate;
        const updatedAt = result.lastUpdatedAt;
        assert.ok(rate === 28000000000n, "Expected rate to be 0");
        assert.ok(updatedAt === 1797747708n, "Expected updatedAt to be 0");
    });

});