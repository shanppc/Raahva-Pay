import {Contract} from "ethers";
import {provider }from "./blockchain.js";
import raahvaPayAbi from "../abi/RaahvaPay.json" with { type: "json" };
import rateOracleAbi from "../abi/RateOracle.json" with { type: "json" };
import { env }from "./env.js";

export const raahvaPayContract = new Contract(
    env.RAAHVA_PAY_ADDRESS, 
    raahvaPayAbi, 
    provider
);
export const rateOracleContract = new Contract(
    env.RATE_ORACLE_ADDRESS, 
    rateOracleAbi, 
    provider
);