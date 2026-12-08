import type { Document, DocumentSource } from "@avvado/shared";
import documentModel, { type DocumentRecord } from "../../models/document.model";
import documentAnalysisModel from "../../models/documentAnalysis.model";
import documentSourceModel, { type DocumentSourceRecord } from "../../models/documentSource.model";
import { backgroundActor } from "../../platform/access";
import { toApiSource } from "../../services/smbCredentials.service";
import { logger } from "../../utils/logger";
import { toApiEntity } from "../../utils/toApiEntity";
import { grantEvents } from "../access/grant.service";
import { documentAnalysisService } from "../ai/DocumentAnalysisService";
import { DocumentIngestionProcessor } from "../ingestion/DocumentIngestionProcessor";
import { enqueueProcessing } from "../ingestion/processingQueue";
import { aiUsageService } from "./aiUsage.service";

const EVERY_TEN_MINUTES = 10 * 60 * 1000;

/**
 * Analyzes documents that wait for a free analysis: per account oldest first, as many as today's limit still
 * allows. Runs at start, every ten minutes (so at most ten minutes after midnight), and when a grant or a limit
 * changes. Runs through the same queue as uploads.
 */
export class WaitingAnalysisWorker {
  private timer?: NodeJS.Timeout;
  private running = false;
  private again = false;

  constructor(private readonly processor = new DocumentIngestionProcessor()) {}

  start() {
    if (this.timer) {
      return;
    }
    this.timer = setInterval(() => this.trigger(), EVERY_TEN_MINUTES);
    this.timer.unref();
    grantEvents.on("changed", this.onGrantChanged);
    this.trigger();
  }

  stop() {
    clearInterval(this.timer);
    this.timer = undefined;
    grantEvents.off("changed", this.onGrantChanged);
  }

  private onGrantChanged = () => this.trigger();

  /** Asks for a run; a request during a run starts one more afterwards, never two at once. */
  trigger(): Promise<void> {
    if (this.running) {
      this.again = true;
      return Promise.resolve();
    }
    this.running = true;
    return enqueueProcessing("Analyzing waiting documents", async () => {
      try {
        do {
          this.again = false;
          await this.runOnce();
        } while (this.again);
      } finally {
        this.running = false;
      }
    });
  }

  /**
   * One pass over every account with waiting documents. Returns how many documents were analyzed. `clock` is
   * asked at every reservation, so a pass that runs past midnight charges the new day.
   */
  async runOnce(clock: () => Date = () => new Date()): Promise<number> {
    const waiting = (await documentModel.model
      .find({ status: "waiting_ai" })
      .sort({ createdAt: 1 })
      .lean()) as DocumentRecord[];
    const byOwner = new Map<string, DocumentRecord[]>();
    for (const document of waiting) {
      byOwner.set(document.ownerId, [...(byOwner.get(document.ownerId) ?? []), document]);
    }

    let analyzed = 0;
    for (const [ownerId, documents] of byOwner) {
      const actor = await backgroundActor(ownerId);
      for (const record of documents) {
        const document = toApiEntity(record) as unknown as Document;
        // Checked before taking from the limit, so a document deleted meanwhile costs nothing.
        const analysis = (await documentAnalysisModel.model
          .findOne({ ownerId, documentId: document.id, status: "waiting" })
          .lean()) as { sourceId?: string } | null;
        if (!analysis || !(await documentModel.model.exists({ _id: document.id, ownerId, status: "waiting_ai" }))) {
          continue;
        }
        // With AI turned off nothing is taken from the limit, and the documents keep waiting with their text.
        if (!(await documentAnalysisService.isEnabled())) {
          return analyzed;
        }
        if (!(await aiUsageService.reserve(actor, clock()))) {
          break;
        }
        if (await this.processor.analyzeWaiting(document, await this.sourceOf(ownerId, analysis.sourceId))) {
          analyzed += 1;
        }
      }
    }
    if (analyzed > 0) {
      logger.info(`Analyzed ${analyzed} waiting document(s).`);
    }
    return analyzed;
  }

  private async sourceOf(ownerId: string, sourceId?: string): Promise<DocumentSource | undefined> {
    if (!sourceId) {
      return undefined;
    }
    const record = await documentSourceModel.model.findOne({ _id: sourceId, ownerId }).lean();
    return toApiSource(record as DocumentSourceRecord | null) ?? undefined;
  }
}

export const waitingAnalysisWorker = new WaitingAnalysisWorker();
