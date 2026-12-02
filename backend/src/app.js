import express from "express";
import helmet from "helmet";
import cors from "cors";

import healthRouter from "./routes/health.routes.js";
import notFound from "./middlewares/notFound.middleware.js";
import errorHandler from "./middlewares/error.middleware.js";

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

// Routes
app.use("/api/v1", healthRouter);

// Error handling (keep these last)
app.use(notFound);
app.use(errorHandler);

export default app;
