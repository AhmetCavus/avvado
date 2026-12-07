import { env } from "./config/env";
import type { Express, NextFunction, Request, Response } from "express";
import { json } from "express";
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";
import { ApiRoutes, type DocumentSource } from "@avvado/shared";

import { setupService } from "./features/setup/setup.service";
import { createDocumentAnalysisRoutes } from "./features/document-analyses/documentAnalysis.routes";
import { createDocumentRoutes } from "./features/documents/document.routes";
import { createDocumentSourceRoutes } from "./features/document-sources/documentSource.routes";
import { createTodoRoutes } from "./features/todos/todo.routes";
import { createCategoryRoutes } from "./features/categories/category.routes";
import { createProcessingRoutes } from "./features/processing/processing.routes";
import { createSetupRoutes } from "./features/setup/setup.routes";
import { createSettingsRoutes } from "./features/settings/settings.routes";
import { createDashboardRoutes } from "./features/dashboard/dashboard.routes";
import { folderWatchService } from "./features/ingestion/folderWatchRegistry";
import documentSourceModel, { type DocumentSourceRecord } from "./models/documentSource.model";
import { requireOperator, requirePerson } from "./platform/access";
import { createAccountRoutes } from "./features/access/account.routes";
import { createAdminRoutes } from "./features/access/admin.routes";
import { deleteOwnedRecords } from "./platform/owned";
import { sealStoredSmbPasswords } from "./platform/sealStoredPasswords";
import { ensureIndexes } from "./platform/indexes";
import { documentService } from "./features/documents/document.service";
import { waitingAnalysisWorker } from "./features/ai-usage/waitingAnalysisWorker";
import { installBoundaryFirst } from "./platform/boundary";
import { toApiSource } from "./services/smbCredentials.service";
import { logger } from "./utils/logger";

const loadServerEnvFile = () => {
  const candidates = [process.cwd(), resolve(process.cwd(), "server"), resolve(process.cwd(), "..", "server")];
  const envPath = candidates.map((dir) => resolve(dir, ".env")).find((candidate) => existsSync(candidate));
  if (!envPath) {
    logger.info("No server env file found, using existing process environment.");
    return;
  }

  logger.info(`Loading server env from: ${envPath}`);
  const content = readFileSync(envPath, "utf8");
  const lines = content.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const index = trimmed.indexOf("=");
    if (index <= 0) {
      continue;
    }

    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim().replace(/^["']|["']$/g, "");
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
};

loadServerEnvFile();
logger.info(`Server runtime PID=${process.pid} platform=${process.platform} cwd=${process.cwd()}`);
logger.info(
  `SMBCLIENT_PATH env = ${process.env.SMBCLIENT_PATH ?? "<unset>"}`
);
logger.info(`PATH head: ${(process.env.PATH ?? "").split(process.platform === "win32" ? ";" : ":").slice(0, 3).join(", ")}`);

process.env.MODELDIR = [
  resolve(__dirname, "models"),
  resolve(process.cwd(), "server", "app", "models"),
  resolve(process.cwd(), "app", "models")
].find((candidate) => existsSync(candidate)) ?? resolve(__dirname, "models");
// Nothing uses the socket, and it would tell every signed-in person about changes.
process.env.ENABLE_WEBSOCKET = "false";
// Yappio needs this to start; older env files call it INITIAL_ADMIN_PASSWORD.
process.env.INITIAL_ADMIN_PASS ??= process.env.INITIAL_ADMIN_PASSWORD;
process.argv[1] = resolve(__dirname, "index.ts");
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { Yappio } = require("yappio") as typeof import("yappio");

const app = new Yappio({
  // Sign-in, accounts and second factors live in yappio-auth; the API checks its tokens.
  oauth: {
    issuer: env.AUTH_ISSUER,
    audience: env.AVVADO_API_URL,
    onAccountDeleted: ({ sub }) => deleteOwnedRecords(sub),
  },
  platform: {
    enabled: true,
    appId: "avvado",
    appName: "avvado",
    version: process.env.npm_package_version ?? "0.1.0",
    environment: process.env.NODE_ENV ?? "development",
    features: {
      documentIngestion: true,
      ocrBridge: true,
      setupWizard: true,
    },
    // Yappio's own profiles no longer sign anyone in; yappio-auth administers the accounts.
    authAdmin: { enabled: false },
  },
});

app.use((server) => {
  installBoundaryFirst(server as Express, env.ALLOWED_ORIGINS);

  server.get(ApiRoutes.health, (_: Request, response: Response) => {
    response.json({ status: "ok" });
  });
  // Everyone's own archive: each route below reads and writes only the caller's records.
  server.use("/api", requirePerson(), json());
  server.use(ApiRoutes.account, createAccountRoutes());
  server.use(ApiRoutes.dashboard, createDashboardRoutes());
  server.use(ApiRoutes.documents, createDocumentRoutes());
  server.use(ApiRoutes.todos, createTodoRoutes());

  // These read folders of this server or change the installation.
  server.use("/api", requireOperator());
  server.use(ApiRoutes.documentAnalyses, createDocumentAnalysisRoutes());
  server.use(ApiRoutes.documentSources, createDocumentSourceRoutes());
  server.use(ApiRoutes.categories, createCategoryRoutes());
  server.use(ApiRoutes.processingJobs, createProcessingRoutes());
  server.use(ApiRoutes.setup, createSetupRoutes());
  server.use(ApiRoutes.settings, createSettingsRoutes());
  server.use("/api/admin", createAdminRoutes());

  server.use("/api", (error: { status?: number; message?: string }, _: Request, response: Response, next: NextFunction) => {
    if (response.headersSent) {
      next(error);
      return;
    }
    const status = error.status ?? 500;
    if (status === 500) {
      logger.error("Request failed", error.message ?? "unknown error");
    }
    response.status(status).json({
      message: status === 413 ? "This file is too large." : status < 500 ? "Invalid request." : "Something went wrong."
    });
  });
});

app.start().then(async () => {
  logger.info("Yappio is up and running");
  await ensureIndexes();
  await sealStoredSmbPasswords();
  await documentService.failInterrupted();
  waitingAnalysisWorker.start();
  await bootstrapIngestion();
});

async function bootstrapIngestion() {
  const state = await setupService.getState();
  if (!state.setupCompleted) {
    logger.info("avvado setup incomplete. Ingestion disabled.");
    return;
  }

  if (!state.ingestionEnabled) {
    logger.info("avvado ingestion disabled by setup setting.");
    return;
  }

  const sources = await documentSourceModel.model.find({ enabled: true, monitoringEnabled: true }).lean();
  if (!sources || sources.length === 0) {
    logger.info("No active document sources configured. Ingestion disabled.");
    return;
  }

  // The watcher tells sources apart by `id`, which lean records carry only as `_id`. It loads passwords itself.
  folderWatchService.start(sources.map((source) => toApiSource(source as DocumentSourceRecord) as DocumentSource));
}
