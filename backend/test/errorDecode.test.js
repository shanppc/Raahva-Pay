import { ethers } from "ethers";
import contractArtifact from "../../SmartContracts/artifacts/contracts/RaahvaPay.sol/RaahvaPay.json" with { type: "json" };

const iface = new ethers.Interface(contractArtifact.abi);
const revertData = "0xec30f4ab"; 


const decodedError = iface.parseError(revertData);
console.log("Error Name:", decodedError?.name);
console.log("Error Args:", decodedError?.args);
