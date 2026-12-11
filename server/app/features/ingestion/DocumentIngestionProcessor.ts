import type {
  Document,
  DocumentAnalysis,
  DocumentSource,
  DocumentTodo,
  PipelineProfile,
  ProcessingJob
} from "@avvado/shared";
import documentAnalysisModel from "../../models/documentAnalysis.model";
import documentTodoModel from "../../models/documentTodo.model";
import pipelineProfileModel from "../../models/pipelineProfile.model";
import { backgroundActor } from "../../platform/access";
import { logger } from "../../utils/logger";
import { documentAnalysisService, type AnalysisOutcome } from "../ai/DocumentAnalysisService";
import { aiUsageService } from "../ai-usage/aiUsage.service";
import { documentService } from "../documents/document.service";
import { OcrBridgeClient } from "../ocr/OcrBridgeClient";
import { processingService } from "../processing/processing.service";

const LANGUAGE_HINTS = ["deu", "eng", "tur"];

/** What text extraction gave; kept on the analysis record, so a waiting document is never extracted twice. */
export type Extraction = {
  text: string;
  textPreview?: string;
  pageCount?: number;
  engine?: string;
  confidence?: number;
  metadata?: Record<string, unknown>;
  warnings: string[];
};

/**
 * Reads a received document and fills its owner's archive: title, tags, summary and to-dos. Two stages:
 * text extraction, then AI analysis within the owner's daily limit. Without a free analysis the document waits
 * (`waiting_ai`) with its text kept, and the waiting worker finishes it later.
 */
export class DocumentIngestionProcessor {
  private ocr = new OcrBridgeClient();

  /** With `jobId`, continues that job record (a run again) instead of creating a new one. */
  async process(document: Document, source?: DocumentSource, options: { jobId?: string } = {}): Promise<void> {
    const { ownerId, id: documentId, originalFilename: fileName, sourcePath: filePath } = document;
    // Deleted while it waited in the queue: deleting removed its jobs too, and none is made again.
    if (!(await documentService.exists(ownerId, documentId))) {
      logger.info(`Document ${documentId} was deleted before it was read; skipped`);
      return;
    }
    const started = {
      status: "running" as const,
      sourceId: source?.id,
      filePath,
      fileName,
      startedAt: new Date().toISOString(),
      ocrStatus: "running" as const
    };
    const continued = options.jobId
      ? await processingService.update(options.jobId, { ...started, logs: ["Run again requested", "PDF received"] })
      : null;
    if (options.jobId && !continued) {
      // The job was removed from the queue meanwhile; the document is still read, under a new job.
      logger.warn(`Job ${options.jobId} is gone; reading document ${documentId} under a new job`);
    }
    const job =
      continued ??
      (await processingService.create({ ownerId, documentId, type: "ocr_extract", ...started, logs: ["PDF received"] }));

    try {
      const profile = await this.pipelineProfile(source);
      if (profile?.steps?.ocrScan === false) {
        await documentService.update(ownerId, documentId, { status: "needs_review" });
        await processingService.update(job.id, {
          status: "skipped",
          finishedAt: new Date().toISOString(),
          warnings: ["OCR extraction is disabled in the pipeline profile."]
        });
        return;
      }

      const file = filePath ?? (await documentService.getFile(ownerId, documentId));
      if (!file) {
        throw new Error("The file is no longer available.");
      }
      const result = await this.ocr.extractText(file, LANGUAGE_HINTS);
      const extraction: Extraction = {
        text: result.text,
        textPreview: result.textPreview,
        pageCount: result.pageCount,
        engine: result.engine,
        confidence: result.confidence,
        metadata: result.metadata as Record<string, unknown>,
        warnings: [...result.warnings]
      };
      const hasText = extraction.text.trim().length > 0;
      const logs = [...job.logs, hasText ? "Text extracted" : "No text found"];

      const wantsAnalysis = hasText && profile?.steps?.aiAnalysis !== false && (await documentAnalysisService.isEnabled());
      if (!wantsAnalysis) {
        await this.finish(document, source, profile, job, extraction, logs, { status: "off" });
        return;
      }

      if (!(await aiUsageService.reserve(await backgroundActor(ownerId)))) {
        await this.park(document, source, job, extraction, logs);
        return;
      }
      const outcome = await this.analyze(document, source, extraction.text);
      await this.finish(document, source, profile, job, extraction, logs, outcome);
    } catch (error) {
      await this.fail(document, job, error);
    }
  }

  /**
   * Finishes a waiting document after the worker reserved an analysis for it. Returns false when the document
   * is gone or no longer waiting.
   */
  async analyzeWaiting(document: Document, source?: DocumentSource): Promise<boolean> {
    const { ownerId, id: documentId, originalFilename: fileName, sourcePath: filePath } = document;
    const waiting = (await documentAnalysisModel.model
      .findOne({ ownerId, documentId, status: "waiting" })
      .lean()) as (DocumentAnalysis & { _id: unknown }) | null;
    if (!waiting?.fullText) {
      return false;
    }
    const job = await processingService.create({
      ownerId,
      documentId,
      type: "ai_analysis",
      status: "running",
      sourceId: source?.id,
      filePath,
      fileName,
      startedAt: new Date().toISOString(),
      ocrStatus: "completed",
      logs: ["AI analysis started after waiting for the daily limit"]
    });
    try {
      const extraction: Extraction = {
        text: waiting.fullText,
        textPreview: waiting.textPreview,
        pageCount: waiting.pageCount,
        engine: waiting.engine,
        confidence: waiting.confidence,
        metadata: waiting.metadata,
        warnings: waiting.warnings ?? []
      };
      const profile = await this.pipelineProfile(source);
      const outcome = await this.analyze(document, source, extraction.text);
      await this.finish(document, source, profile, job, extraction, job.logs, outcome);
    } catch (error) {
      await this.fail(document, job, error);
    }
    return true;
  }

  private analyze(document: Document, source: DocumentSource | undefined, text: string): Promise<AnalysisOutcome> {
    return documentAnalysisService.analyze({
      extractedText: text,
      originalFilename: document.originalFilename,
      documentType: source?.documentType,
      cabinet: source?.cabinet,
      baseTags: source?.baseTags
    });
  }

  /** Keeps the text and waits for a free analysis. Not a failure, and it survives restarts. */
  private async park(
    document: Document,
    source: DocumentSource | undefined,
    job: ProcessingJob,
    extraction: Extraction,
    logs: string[]
  ): Promise<void> {
    const { ownerId, id: documentId, originalFilename: fileName, sourcePath: filePath } = document;
    if (!(await documentService.exists(ownerId, documentId))) {
      return;
    }
    const now = new Date().toISOString();
    await documentAnalysisModel.model.deleteMany({ ownerId, documentId });
    const analysis = await documentAnalysisModel.model.create({
      ownerId,
      documentId,
      processingJobId: job.id,
      sourceId: source?.id,
      filePath: filePath ?? fileName,
      fileName,
      textPreview: extraction.textPreview,
      // Kept until the analysis, whatever the profile says, so the text is not extracted twice.
      fullText: extraction.text,
      fullTextStored: true,
      pageCount: extraction.pageCount,
      engine: extraction.engine,
      metadata: extraction.metadata,
      warnings: extraction.warnings,
      status: "waiting",
      extractedEntities: [],
      suggestedTags: [],
      suggestedMetadata: {},
      suggestedTodos: [],
      confidence: extraction.confidence,
      createdAt: now,
      updatedAt: now
    } as Omit<DocumentAnalysis, "id">);
    await documentService.update(ownerId, documentId, { status: "waiting_ai" });
    await processingService.update(job.id, {
      status: "completed",
      finishedAt: now,
      analysisId: String(analysis._id),
      ocrStatus: "completed",
      ocrTextPreview: extraction.textPreview,
      pageCount: extraction.pageCount,
      engine: extraction.engine,
      warnings: extraction.warnings,
      logs: [...logs, "AI analysis waits: today's limit is reached"]
    });
  }

  private async finish(
    document: Document,
    source: DocumentSource | undefined,
    profile: PipelineProfile | null,
    job: ProcessingJob,
    extraction: Extraction,
    logs: string[],
    outcome: AnalysisOutcome
  ): Promise<void> {
    const { ownerId, id: documentId, originalFilename: fileName, sourcePath: filePath } = document;
    const hasText = extraction.text.trim().length > 0;
    const warnings = [...extraction.warnings];
    if (outcome.status === "failed") {
      // The extracted text is still worth keeping when the agent cannot answer.
      warnings.push(outcome.reason);
    }
    const allLogs = [...logs];
    if (outcome.status !== "off") {
      allLogs.push(outcome.status === "done" ? "AI analysis completed" : "AI analysis failed");
    }
    const suggested = outcome.status === "done" ? outcome.result : undefined;

    // The person may have deleted the document, or their account, in the meantime.
    if (!(await documentService.exists(ownerId, documentId))) {
      return;
    }

    const now = new Date().toISOString();
    const saveFullText = profile?.settings?.saveFullOcrText ?? false;
    await documentAnalysisModel.model.deleteMany({ ownerId, documentId });
    const analysis = await documentAnalysisModel.model.create({
      ownerId,
      documentId,
      processingJobId: job.id,
      sourceId: source?.id,
      filePath: filePath ?? fileName,
      fileName,
      textPreview: extraction.textPreview,
      fullText: saveFullText ? extraction.text : undefined,
      fullTextStored: saveFullText,
      pageCount: extraction.pageCount,
      engine: extraction.engine,
      summary: suggested?.summary,
      detectedLanguage: suggested?.language,
      metadata: extraction.metadata,
      warnings,
      status: hasText ? "completed" : "empty",
      extractedEntities: [],
      suggestedTitle: suggested?.title,
      suggestedTags: suggested?.tags ?? [],
      suggestedMetadata: suggested ? { documentType: suggested.documentType } : {},
      suggestedTodos: suggested?.todos ?? [],
      confidence: extraction.confidence,
      createdAt: now,
      updatedAt: now
    } as Omit<DocumentAnalysis, "id">);

    // A changed folder file is read again; its earlier suggestions make way for the new ones.
    await documentTodoModel.model.deleteMany({ ownerId, documentId, source: "ai" });
    if (suggested && profile?.steps?.createTodos !== false) {
      await documentTodoModel.model.insertMany(
        suggested.todos.map(
          (todo): Omit<DocumentTodo, "id"> => ({
            ...todo,
            ownerId,
            documentId,
            priority: todo.priority ?? "medium",
            status: "open",
            source: "ai",
            createdAt: now,
            updatedAt: now
          })
        )
      );
    }

    await documentService.update(ownerId, documentId, {
      ...(suggested && {
        title: suggested.title,
        tags: suggested.tags,
        documentType: suggested.documentType || document.documentType
      }),
      status: hasText && outcome.status !== "failed" ? "imported" : "needs_review"
    });
    await processingService.update(job.id, {
      status: "completed",
      finishedAt: now,
      analysisId: String(analysis._id),
      ocrStatus: hasText ? "completed" : "empty",
      ocrTextPreview: extraction.textPreview,
      pageCount: extraction.pageCount,
      engine: extraction.engine,
      warnings,
      logs: allLogs
    });
  }

  private async fail(document: Document, job: ProcessingJob, error: unknown): Promise<void> {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    await documentService.update(document.ownerId, document.id, { status: "failed" });
    await processingService.update(job.id, {
      status: "failed",
      ocrStatus: "failed",
      errorMessage,
      finishedAt: new Date().toISOString(),
      logs: [...job.logs, "Reading failed"]
    });
    logger.error("Reading a document failed", `document=${document.id}`, errorMessage);
  }

  async pipelineProfile(source?: DocumentSource): Promise<PipelineProfile | null> {
    return source?.pipelineProfileId
      ? ((await pipelineProfileModel.model.findById(source.pipelineProfileId).lean()) as PipelineProfile | null)
      : null;
  }
}
