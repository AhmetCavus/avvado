import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import type { Document } from "@avvado/shared";
import { documentAnalysisService } from "../app/features/ai/DocumentAnalysisService";
import { setReanalysisProcessor } from "../app/features/documents/document.service";
import { DocumentIngestionProcessor } from "../app/features/ingestion/DocumentIngestionProcessor";
import { enqueueProcessing } from "../app/features/ingestion/processingQueue";
import { processingService } from "../app/features/processing/processing.service";
import { HttpError } from "../app/platform/http";
import aiUsageModel from "../app/models/aiUsage.model";
import appSettingModel from "../app/models/appSetting.model";
import capabilityGrantModel from "../app/models/capabilityGrant.model";
import documentModel from "../app/models/document.model";
import documentAnalysisModel from "../app/models/documentAnalysis.model";
import documentFileModel from "../app/models/documentFile.model";
import documentSourceModel from "../app/models/documentSource.model";
import documentTodoModel from "../app/models/documentTodo.model";
import knownAccountModel from "../app/models/knownAccount.model";
import pipelineProfileModel from "../app/models/pipelineProfile.model";
import processingJobModel from "../app/models/processingJob.model";
import { FakeModel, useFake } from "./support/fakeModel";

const OWNER = "anna";

let documents: FakeModel;
let jobs: FakeModel;
let todos: FakeModel;
let settings: FakeModel;
let files: FakeModel;
let agentCalls: number;

const answer = {
  title: "Stromrechnung",
  summary: "Rechnung",
  language: "de",
  documentType: "invoice",
  tags: ["strom"],
  todos: [{ title: "Rechnung bezahlen", priority: "high" as const }]
};

beforeEach(async () => {
  documents = useFake(documentModel);
  jobs = useFake(processingJobModel);
  todos = useFake(documentTodoModel);
  settings = useFake(appSettingModel);
  files = useFake(documentFileModel);
  useFake(documentAnalysisModel);
  useFake(aiUsageModel, new FakeModel([["ownerId", "day"]]));
  useFake(documentSourceModel);
  useFake(pipelineProfileModel);
  useFake(capabilityGrantModel, new FakeModel([["ownerId", "capability"]]));
  const known = useFake(knownAccountModel, new FakeModel([["ownerId"]]));
  await known.create({ ownerId: OWNER, role: "user", name: "", email: "", firstSeenAt: "x", lastSeenAt: "x" });
  await settings.create({ key: "ocr-ai", ocrBridgeUrl: "x", ocrLanguages: ["deu"], aiProvider: "agent", aiDailyLimit: 5, aiRaisedDailyLimit: 200 });
  agentCalls = 0;
  (documentAnalysisService as unknown as { provider: unknown }).provider = {
    analyze: async () => {
      agentCalls += 1;
      return answer;
    }
  };
});

export const processor = () => {
  const instance = new DocumentIngestionProcessor();
  (instance as unknown as { ocr: unknown }).ocr = {
    extractText: async () => ({ text: "Rechnung", textPreview: "Rechnung", pageCount: 1, engine: "test", confidence: 1, metadata: {}, warnings: [] })
  };
  return instance;
};

const upload = async (): Promise<Document> => {
  const record = await documents.create({
    ownerId: OWNER,
    title: "upload.pdf",
    originalFilename: "upload.pdf",
    tags: [],
    metadata: {},
    status: "processing",
    hasFile: true,
    createdAt: "2026-12-11T00:00:00.000Z",
    updatedAt: "x"
  });
  await files.create({ ownerId: OWNER, documentId: record._id, content: Buffer.from("%PDF-1.4"), createdAt: "x" });
  return { ...(record as unknown as Document), id: record._id };
};

describe("processing continues an existing job", () => {
  test("a run with jobId updates that job and creates no second one", async () => {
    const document = await upload();
    await processor().process(document);
    assert.equal(jobs.docs.length, 1);
    const jobId = jobs.docs[0]!._id;

    await processor().process(document, undefined, { jobId });
    assert.equal(jobs.docs.length, 1);
    assert.equal(jobs.docs[0]!._id, jobId);
    assert.equal(jobs.docs[0]!.status, "completed");
    assert.equal((jobs.docs[0]!.logs as string[])[0], "Run again requested");
    assert.equal(agentCalls, 2);
  });

  test("a jobId that is gone falls back to a new job", async () => {
    const document = await upload();
    await processor().process(document, undefined, { jobId: "000000000000000000000000" });
    assert.equal(jobs.docs.length, 1);
    assert.equal(jobs.docs[0]!.status, "completed");
  });
});

/** Waits until everything queued so far has been read. */
const drain = () => enqueueProcessing("test", async () => undefined);

/** A processor whose text extraction waits until `open()` is called. */
const gated = () => {
  let open = () => {};
  const gate = new Promise<void>((resolve) => (open = resolve));
  const instance = processor();
  const ocr = (instance as unknown as { ocr: { extractText: () => Promise<unknown> } }).ocr;
  const extract = ocr.extractText;
  ocr.extractText = async () => {
    await gate;
    return extract();
  };
  return { instance, open: () => open() };
};

// The route only adds `found()` (404 for null) and status 202 to the service, so the service is tested with the
// same mapping; yappio's signed-in account cannot be set from a test.
const runAgain = async (ownerId: string, jobId: string) => {
  try {
    const job = await processingService.runAgain(ownerId, jobId);
    return job ? { status: 202, body: job as unknown as Record<string, unknown> } : { status: 404, body: { message: "processing job not found" } };
  } catch (error) {
    if (error instanceof HttpError) {
      return { status: error.status, body: { message: error.message } };
    }
    throw error;
  }
};

describe("running a job's document again", () => {
  beforeEach(() => setReanalysisProcessor(processor()));
  const readOnce = async () => {
    const document = await upload();
    await processor().process(document);
    return { document, jobId: String(jobs.docs[0]!._id) };
  };

  test("runs the document again under the same job", async () => {
    const { jobId } = await readOnce();
    const response = await runAgain(OWNER, jobId);
    assert.equal(response.status, 202);
    assert.equal(response.body.id, jobId);
    assert.equal(response.body.status, "pending");
    await drain();
    assert.equal(jobs.docs.length, 1);
    assert.equal(jobs.docs[0]!.status, "completed");
    assert.equal(agentCalls, 2);
  });

  test("another account's job is not found", async () => {
    const { jobId } = await readOnce();
    const response = await runAgain("bert", jobId);
    assert.equal(response.status, 404);
    assert.equal(jobs.docs[0]!.status, "completed");
  });

  test("a second press while the first run is pending is refused", async () => {
    const { jobId } = await readOnce();
    const { instance, open } = gated();
    setReanalysisProcessor(instance);
    const first = await runAgain(OWNER, jobId);
    const second = await runAgain(OWNER, jobId);
    open();
    await drain();
    assert.equal(first.status, 202);
    assert.deepEqual(second, { status: 409, body: { message: "This document is already being read." } });
    assert.equal(agentCalls, 2, "the first read plus one run again");
  });

  test("a job whose document was deleted is refused", async () => {
    const { document, jobId } = await readOnce();
    documents.docs.splice(documents.docs.findIndex((doc) => doc._id === document.id), 1);
    const response = await runAgain(OWNER, jobId);
    assert.deepEqual(response, { status: 409, body: { message: "The document was deleted." } });
  });

  test("a source file that is gone is refused and the job is unchanged", async () => {
    const record = await documents.create({
      ownerId: OWNER,
      title: "gone.pdf",
      originalFilename: "gone.pdf",
      sourcePath: "/nonexistent/avvado-test/gone.pdf",
      tags: [],
      metadata: {},
      status: "imported",
      hasFile: false,
      createdAt: "x",
      updatedAt: "x"
    });
    const job = await jobs.create({ ownerId: OWNER, documentId: record._id, type: "ocr_extract", status: "completed", logs: ["done"], createdAt: "x", updatedAt: "x" });
    const before = structuredClone(jobs.docs[0]);
    const response = await runAgain(OWNER, String(job._id));
    assert.deepEqual(response, { status: 409, body: { message: "The file is no longer available." } });
    assert.deepEqual(jobs.docs[0], before);
  });
});

describe("what running again changes", () => {
  beforeEach(() => setReanalysisProcessor(processor()));

  test("AI to-dos are replaced and manual to-dos are kept", async () => {
    const document = await upload();
    await processor().process(document);
    await todos.create({ ownerId: OWNER, documentId: document.id, title: "Mine", priority: "low", status: "open", source: "manual", createdAt: "x", updatedAt: "x" });
    assert.deepEqual(todos.docs.map((todo) => todo.source).sort(), ["ai", "manual"]);
    const firstAiTodo = todos.docs.find((todo) => todo.source === "ai")!._id;

    await processingService.runAgain(OWNER, String(jobs.docs[0]!._id));
    await drain();

    const ai = todos.docs.filter((todo) => todo.source === "ai");
    assert.equal(ai.length, 1);
    assert.notEqual(ai[0]!._id, firstAiTodo, "the AI to-do was created anew");
    assert.equal(todos.docs.filter((todo) => todo.source === "manual").length, 1);
  });

  test("with the daily limit used up the document waits for AI", async () => {
    const document = await upload();
    await processor().process(document);
    Object.assign(settings.docs[0]!, { aiDailyLimit: 1 });

    await processingService.runAgain(OWNER, String(jobs.docs[0]!._id));
    await drain();

    assert.equal(documents.docs.find((doc) => doc._id === document.id)?.status, "waiting_ai");
    assert.equal(agentCalls, 1, "the run again did not reach the agent");
  });
});

describe("whether a job's document still exists", () => {
  test("list and detail say so for an existing and a deleted document", async () => {
    const kept = await upload();
    await processor().process(kept);
    const gone = await upload();
    await processor().process(gone);
    documents.docs.splice(documents.docs.findIndex((doc) => doc._id === gone.id), 1);

    const { items } = await processingService.list(OWNER);
    const byDocument = Object.fromEntries(items.map((job) => [job.documentId, job.documentExists]));
    assert.deepEqual(byDocument, { [kept.id]: true, [gone.id]: false });

    const keptJob = items.find((job) => job.documentId === kept.id)!;
    const goneJob = items.find((job) => job.documentId === gone.id)!;
    assert.equal((await processingService.getDetail(OWNER, keptJob.id))?.documentExists, true);
    assert.equal((await processingService.getDetail(OWNER, goneJob.id))?.documentExists, false);
  });
});

describe("review findings", () => {
  beforeEach(() => setReanalysisProcessor(processor()));

  test("two requests on different finished jobs of one document read it only once", async () => {
    const document = await upload();
    await processor().process(document);
    // A second finished job for the same document, as the waiting worker leaves one.
    const second = await jobs.create({ ownerId: OWNER, documentId: document.id, type: "ai_analysis", status: "completed", logs: ["done"], createdAt: "y", updatedAt: "y" });
    const { instance, open } = gated();
    setReanalysisProcessor(instance);

    const results = await Promise.all([runAgain(OWNER, String(jobs.docs[0]!._id)), runAgain(OWNER, String(second._id))]);
    open();
    await drain();

    assert.deepEqual(results.map((result) => result.status).sort(), [202, 409]);
    assert.equal(agentCalls, 2, "the first read plus exactly one run again");
  });

  test("a document deleted while its run again waits in the queue gets no new job", async () => {
    const document = await upload();
    await processor().process(document);
    const jobId = String(jobs.docs[0]!._id);
    // Something else is being read first, so the run again waits in the queue.
    let release = () => {};
    const blocker = new Promise<void>((resolve) => (release = resolve));
    void enqueueProcessing("blocker", () => blocker);

    assert.equal((await runAgain(OWNER, jobId)).status, 202);
    const { documentService } = await import("../app/features/documents/document.service");
    await documentService.remove(OWNER, document.id);
    release();
    await drain();

    assert.equal(jobs.docs.length, 0, "no job was created for the deleted document");
    assert.equal(agentCalls, 1, "the deleted document was not read again");
  });
});
