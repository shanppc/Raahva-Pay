import express from "express";
import helmet from "helmet";
import cors from "cors";

// Routes //
import healthRouter from "./routes/health.routes.js";
import authRoutes from "./routes/auth.routes.js";
import webhookRoutes from "./routes/webhook.routes.js";
import quoteRoutes from "./routes/quote.routes.js";
import zblRoutes from "./routes/zbl.routes.js";

import notFound from "./middlewares/notFound.middleware.js";
import errorHandler from "./middlewares/error.middleware.js";

const app = express();

app.use(helmet());
app.use(cors());

// Alchemy webhook must receive the raw body for sign verification
app.use(
  "/api/v1/webhooks/alchemy",
  express.raw({ type: "application/json" })
);

// Normal JSON parsing for the rest of the API
app.use(express.json());

// Routes
app.use("/api/v1", healthRouter);
app.use("/api/v1/auth", authRoutes)
app.use("/api/v1/webhooks", webhookRoutes);
app.use("/api/quotes", quoteRoutes);
app.use("/api/zbl", zblRoutes);

// Error handling (keep these last)
app.use(notFound);
app.use(errorHandler);

export default app;