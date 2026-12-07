import { watch, FSWatcher } from "chokidar";
import { basename } from "node:path";
import { existsSync } from "node:fs";
import { logger } from "../../utils/logger";
import { isSmbPath, listSmbPdfFiles } from "../../services/smbPath.service";
import { DocumentSource } from "@avvado/shared";
import { waitForStableFile } from "./FileStabilityService";
import { resolveSmbCredentials } from "../../services/smbCredentials.service";
import { backgroundActor } from "../../platform/access";
import { documentService } from "../documents/document.service";
import { DocumentIngestionProcessor } from "./DocumentIngestionProcessor";

const SMB_POLL_INTERVAL_MS = 5000;

type WatchRegistration = {
  source: DocumentSource;
  timers: Map<string, NodeJS.Timeout>;
  close: () => void;
};

export class FolderWatchService {
  private watchers = new Map<string, WatchRegistration>();
  private processor = new DocumentIngestionProcessor();
  private activeProcessing = new Set<string>();
  private recentProcessed = new Map<string, number>();

  start(sources: DocumentSource[]) {
    const activeSourceIds = new Set<string>();
    sources.forEach((source) => {
      if (!source.id) {
        return;
      }
      activeSourceIds.add(source.id);
      this.syncSource(source);
    });

    for (const sourceId of Array.from(this.watchers.keys())) {
      if (!activeSourceIds.has(sourceId)) {
        this.stopSource(sourceId);
      }
    }
  }

  syncSource(source: DocumentSource) {
    if (!source.id) {
      return;
    }

    if (!source.enabled || !source.monitoringEnabled || !source.inputPath) {
      this.stopSource(source.id);
      return;
    }

    if (source.pathMode === "smb" && isSmbPath(source.inputPath)) {
      void this.registerSmbWatcher(source);
      return;
    }

    if (!existsSync(source.inputPath)) {
      logger.info("Input path does not exist yet; skipping watcher registration", `source=${source.key}`, `path=${source.inputPath}`);
      this.stopSource(source.id);
      return;
    }

    const existing = this.watchers.get(source.id);
    if (existing?.source.inputPath === source.inputPath) {
      existing.source = source;
      return;
    }

    this.stopSource(source.id);

    const timers = new Map<string, NodeJS.Timeout>();
    const watcher = watch(source.inputPath, {
      ignoreInitial: true,
      depth: 1,
      awaitWriteFinish: {
        stabilityThreshold: 1200,
        pollInterval: 200
      }
    });

    const schedule = (filePath: string) => {
      if (!this.shouldProcessFile(filePath)) {
        return;
      }
      const existingTimer = timers.get(filePath);
      if (existingTimer) {
        clearTimeout(existingTimer);
      }
      const timeout = setTimeout(() => {
        timers.delete(filePath);
        void this.handleDetectedFile(source, filePath);
      }, 500);
      timers.set(filePath, timeout);
    };

    watcher.on("add", schedule);
    watcher.on("change", schedule);
    watcher.on("error", (error) => {
      logger.error("Folder watcher error", `source=${source.key}`, error instanceof Error ? error.message : String(error));
    });

    this.watchers.set(source.id, {
      source,
      timers,
      close: () => {
        timers.forEach((timeout) => clearTimeout(timeout));
        void watcher.close();
      }
    });
    logger.info("Monitoring started for source", `source=${source.key}`, `path=${source.inputPath}`);
  }

  /**
   * On whose behalf, and with which credentials, the next poll connects. Loaded right before each use, so a
   * changed role, allowlist or password applies without a restart.
   */
  private async loadSmbAccess(source: DocumentSource) {
    const actor = await backgroundActor(source.ownerId);
    return { actor, credentials: await resolveSmbCredentials(actor, source) };
  }

  private async registerSmbWatcher(source: DocumentSource) {
    if (!source.id) {
      return;
    }

    const existing = this.watchers.get(source.id);
    if (existing?.source.inputPath === source.inputPath) {
      existing.source = source;
      return;
    }

    this.stopSource(source.id);

    const { credentials } = await this.loadSmbAccess(source);
    if (!credentials.smbUsername || !credentials.smbPassword) {
      logger.warn("SMB monitoring skipped because credentials are missing.", `source=${source.key}`);
      return;
    }

    const knownFiles = new Map<string, number>();
    const pendingFiles = new Map<string, number>();
    let initialized = false;

    const poll = async () => {
      try {
        const { actor, credentials: current } = await this.loadSmbAccess(source);
        const files = await listSmbPdfFiles(actor, source.inputPath, current);
        const currentPaths = new Set(files.map((file) => file.path));

        if (!initialized) {
          files.forEach((file) => knownFiles.set(file.path, file.size));
          initialized = true;
          logger.info("Monitoring started for SMB source", `source=${source.key}`, `path=${source.inputPath}`);
          return;
        }

        for (const file of files) {
          const knownSize = knownFiles.get(file.path);
          if (knownSize === file.size) {
            pendingFiles.delete(file.path);
            continue;
          }

          const pendingSize = pendingFiles.get(file.path);
          if (pendingSize === file.size) {
            pendingFiles.delete(file.path);
            knownFiles.set(file.path, file.size);
            void this.handleDetectedFile(source, file.path, true);
            continue;
          }

          pendingFiles.set(file.path, file.size);
        }

        for (const filePath of Array.from(pendingFiles.keys())) {
          if (!currentPaths.has(filePath)) {
            pendingFiles.delete(filePath);
          }
        }
      } catch (error) {
        logger.error(
          "SMB monitoring poll failed",
          `source=${source.key}`,
          error instanceof Error ? error.message : String(error)
        );
      }
    };

    await poll();
    const interval = setInterval(() => {
      void poll();
    }, SMB_POLL_INTERVAL_MS);

    this.watchers.set(source.id, {
      source,
      timers: new Map(),
      close: () => clearInterval(interval)
    });
  }

  private shouldProcessFile(filePath: string) {
    const name = basename(filePath).toLowerCase();
    if (!name.endsWith(".pdf")) {
      return false;
    }
    if (name.startsWith(".") || name.startsWith("~")) {
      return false;
    }
    if (name.endsWith(".tmp.pdf") || name.endsWith(".partial.pdf")) {
      return false;
    }
    return true;
  }

  private async handleDetectedFile(source: DocumentSource, filePath: string, skipStableCheck = false) {
    const processKey = `${source.id ?? source.key}:${filePath}`;
    const lastProcessedAt = this.recentProcessed.get(processKey);
    if (this.activeProcessing.has(processKey)) {
      logger.info("Skipping duplicate file detection because processing is already active", `source=${source.key}`, `file=${filePath}`);
      return;
    }
    if (lastProcessedAt && Date.now() - lastProcessedAt < 60_000) {
      logger.info("Skipping duplicate file detection because file was processed recently", `source=${source.key}`, `file=${filePath}`);
      return;
    }

    logger.info("File detected", `source=${source.key}`, `file=${filePath}`);

    try {
      this.activeProcessing.add(processKey);
      if (!skipStableCheck) {
        await waitForStableFile(filePath);
      }
      const document = await documentService.receive({
        ownerId: source.ownerId,
        fileName: basename(filePath),
        filePath,
        source
      });
      await this.processor.process(document, source);
      logger.info("OCR pipeline finished for detected file", `source=${source.key}`, `file=${filePath}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown file monitoring error";
      logger.error("Job failed for detected file", `source=${source.key}`, `file=${filePath}`, message);
    } finally {
      this.activeProcessing.delete(processKey);
      this.recentProcessed.set(processKey, Date.now());
    }
  }

  stopSource(sourceId: string) {
    const entry = this.watchers.get(sourceId);
    if (!entry) {
      return;
    }
    entry.close();
    this.watchers.delete(sourceId);
    logger.info("Monitoring stopped for source", `sourceId=${sourceId}`);
  }

  stop() {
    for (const sourceId of Array.from(this.watchers.keys())) {
      this.stopSource(sourceId);
    }
  }
}
