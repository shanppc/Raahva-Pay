import { prisma } from "../src/config/database.js";
import { env } from "../src/config/env.js";

async function main() {
  const operation = await prisma.blockchainOperation.create({
    data: {
      rampRequestId: "cmyb8ia45000378vbaxgfkhop",
      type: "SETTLE_OFF_RAMP",
      status: "SUBMITTED",
      chainId: BigInt(env.ARC_CHAIN_ID),
      contractAddress: env.RAAHVA_PAY_ADDRESS.toLowerCase(),
      txHash: "0x" + "ab".repeat(32),
      idempotencyKey: "TEST_PENDING_RECONCILIATION_001",
      submittedAt: new Date(),
    },
  });

  console.log(operation.id);

  console.log("Test operation created:", operation.id);
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
