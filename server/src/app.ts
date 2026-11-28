import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { apiFailure, apiSuccess } from "../../shared/api-response";
import type { ApplicationConfig } from "../../shared/application-config";
import { toPublicApplicationConfig } from "../../shared/application-config";
import { databaseStatus } from "./db";
import { HttpError } from "./lib/security";
import { adminRouter, authRouter, cartRouter, checkoutRouter, couponRouter, customerRouter, paymentRouter, publicRouter, reviewRouter } from "./routes/api";

function requireDatabase(_req: Request, res: Response, next: NextFunction) {
  if (databaseStatus() !== "connected") {
    res.status(503).json(apiFailure("The database is unavailable."));
    return;
  }
  next();
}

function requireOnlinePayments(config: ApplicationConfig) {
  return (_req: Request, res: Response, next: NextFunction) => {
    if (!config.features.onlinePaymentsEnabled) {
      res.status(404).json(apiFailure("Online payment is not switched on."));
      return;
    }
    next();
  };
}

export function createApp(config: ApplicationConfig) {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN?.split(",").map((origin) => origin.trim()).filter(Boolean) || ["http://localhost:3000"],
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  if (process.env.NODE_ENV !== "test") {
    app.use(
      rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 300,
        standardHeaders: true,
        legacyHeaders: false,
      }),
    );
  }

  app.get("/api/v1/health", (_req, res) => {
    res.json(apiSuccess({ service: "vedora-api", database: databaseStatus() }));
  });

  app.get("/api/v1/config", (_req, res) => {
    res.json(apiSuccess(toPublicApplicationConfig(config)));
  });

  app.use("/api/v1/admin", requireDatabase, adminRouter());
  app.use("/api/v1", requireDatabase, publicRouter());
  app.use("/api/v1/auth", requireDatabase, authRouter());
  app.use("/api/v1/customer", requireDatabase, customerRouter());
  app.use("/api/v1/cart", requireDatabase, cartRouter());
  app.use("/api/v1/checkout", requireDatabase, checkoutRouter());
  app.use("/api/v1/coupons", requireDatabase, couponRouter());
  app.use("/api/v1/reviews", requireDatabase, reviewRouter());
  app.use("/api/v1/payments", requireOnlinePayments(config), requireDatabase, paymentRouter());

  app.use((_req, res) => {
    res.status(404).json(apiFailure("Not found."));
  });

  app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof HttpError) {
      res.status(error.status).json(apiFailure(error.message, error.errors));
      return;
    }
    const message = process.env.NODE_ENV === "production" ? "Something went wrong." : error.message;
    res.status(500).json(apiFailure(message || "Something went wrong."));
  });

  return app;
}
