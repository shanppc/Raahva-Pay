import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing");
}

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  options: {
    timezone: "UTC",
  },
});

export const prisma = new PrismaClient({
  adapter,
  log: ["warn", "error"],
});
