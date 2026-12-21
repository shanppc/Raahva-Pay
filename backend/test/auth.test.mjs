import { Wallet } from "ethers";
import "dotenv/config";


const BASE_URL = "http://localhost:3000";
const PRIVATE_KEY = process.env.PRIVATE_KEY;

const wallet = new Wallet(PRIVATE_KEY);
const walletAddress = wallet.address;

function createAuthMessage(addr, nonce) {
  return `Raahva Pay Authentication
  Wallet: ${addr}
  Nonce: ${nonce}
  Purpose: Sign in to Raahva Pay`;
}

async function run() {
  // Step 1: Request nonce
  const nonceRes = await fetch(`${BASE_URL}/api/v1/auth/nonce`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ walletAddress }),
  });
  const nonceData = await nonceRes.json();
  console.log("Nonce response:", nonceRes.status, nonceData);

  if (!nonceRes.ok) return;

  // Step 2: Sign exact message (note: your DB stores lowercase walletAddress)
  const message = createAuthMessage(
    walletAddress.toLowerCase(),
    nonceData.nonce
  );
  const signature = await wallet.signMessage(message);
  console.log("Signature:", signature);

  // Step 3: Verify signature
  const verifyRes = await fetch(`${BASE_URL}/api/v1/auth/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      walletAddress,
      signature,
    }),
  });
  const verifyData = await verifyRes.json();
  console.log("Verify response:", verifyRes.status, verifyData);
}

run();