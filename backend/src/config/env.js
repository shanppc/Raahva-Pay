import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
    NODE_ENV: z.enum(["development", "production", "test"])
        .default("development"),

    PORT: z.coerce.number()
        .int()
        .min(1)
        .max(65535)
        .default(5000),

    DATABASE_URL: z.string()
        .min(1, "DATABASE_URL is required")
        .refine(
            (value) => value.startsWith("postgresql://") ||
                       value.startsWith("postgres://"),
            "DATABASE_URL must be a PostgreSQL connection URL"
        ),
    JWT_SECRET: z.string()
        .min(32, "JWT secret >= 32 characters"),

    ARC_RPC_URL: z.string()
        .min(1, "RPC URL is required"),

    ARC_CHAIN_ID: z.coerce.number()
        .int()
        .min(1)
        .default(5042002),

    RAAHVA_PAY_ADDRESS: z.string()
        .min(1, "Address is required"),
        
    RATE_ORACLE_ADDRESS: z.string()
        .min(1, "Rate Oracle address is required"),
    ALCHEMY_WEBHOOK_SIGNING_KEY: z.string()
        .min(1, "Alchemy webhook signing key is required"),

    ZBL_API_BASE_URL: z.string()
        .min(1, "ZBL base url is required")
        .refine(
            (value) => value.startsWith("https://"),
            "URL must be a HTTP connection URL"
        ),
    ZBL_INTERNAL_API_KEY: z.string()
        .min(1, "internal api key is required"),
    

});

const result = envSchema.safeParse(process.env);

if (!result.success) {
    console.error("Invalid environment configuration:");

    for (const issue of result.error.issues) {
        console.error(`- ${issue.path.join(".")}: ${issue.message}`);
    }

    throw new Error("Application configuration validation failed");
}

export const env = Object.freeze(result.data);
