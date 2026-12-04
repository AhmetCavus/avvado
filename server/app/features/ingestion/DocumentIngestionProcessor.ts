import type { Document, DocumentAnalysis, DocumentSource, DocumentTodo, PipelineProfile } from "@avvado/shared";
import documentAnalysisModel from "../../models/documentAnalysis.model";
import documentTodoModel from "../../models/documentTodo.model";
import pipelineProfileModel from "../../models/pipelineProfile.model";
import { logger } from "../../utils/logger";
import { documentAnalysisService } from "../ai/DocumentAnalysisService";
import { documentService } from "../documents/document.service";
import { OcrBridgeClient } from "../ocr/OcrBridgeClient";
import { processingService } from "../processing/processing.service";

const LANGUAGE_HINTS = ["deu", "eng", "tur"];

/** Reads a received document and fills its owner's archive: title, tags, summary and to-dos. */
export class DocumentIngestionProcessor {
  private ocr = new OcrBridgeClient();

  async process(document: Document, source?: DocumentSource): Promise<void> {
    const { ownerId, id: documentId, originalFilename: fileName, sourcePath: filePath } = document;
    const startedAt = new Date().toISOString();
    const job = await processingService.create({
      ownerId,
      documentId,
      type: "ocr_extract",
      status: "running",
      sourceId: source?.id,
      filePath,
      fileName,
      startedAt,
      ocrStatus: "running",
      logs: ["PDF received"]
    });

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
      const extraction = await this.ocr.extractText(file, LANGUAGE_HINTS);
      const hasText = extraction.text.trim().length > 0;
      const warnings = [...extraction.warnings];
      const logs = [...job.logs, hasText ? "Text extracted" : "No text found"];

      const outcome =
        hasText && profile?.steps?.aiAnalysis !== false
          ? await documentAnalysisService.analyze({
              extractedText: extraction.text,
              originalFilename: fileName,
              documentType: source?.documentType,
              cabinet: source?.cabinet,
              baseTags: source?.baseTags
            })
          : { status: "off" as const };
      if (outcome.status === "failed") {
        // The extracted text is still worth keeping when the agent cannot answer.
        warnings.push(outcome.reason);
      }
      if (outcome.status !== "off") {
        logs.push(outcome.status === "done" ? "AI analysis completed" : "AI analysis failed");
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
        metadata: extraction.metadata as Record<string, unknown>,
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
        logs
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      await documentService.update(ownerId, documentId, { status: "failed" });
      await processingService.update(job.id, {
        status: "failed",
        ocrStatus: "failed",
        errorMessage,
        finishedAt: new Date().toISOString(),
        logs: [...job.logs, "Reading failed"]
      });
      logger.error("Reading a document failed", `document=${documentId}`, errorMessage);
    }
  }

  private async pipelineProfile(source?: DocumentSource): Promise<PipelineProfile | null> {
    return source?.pipelineProfileId
      ? ((await pipelineProfileModel.model.findById(source.pipelineProfileId).lean()) as PipelineProfile | null)
      : null;
  }
}
