import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import type { Document } from "@avvado/shared";
import { documentAnalysisService } from "../app/features/ai/DocumentAnalysisService";
import { WaitingAnalysisWorker } from "../app/features/ai-usage/waitingAnalysisWorker";
import { grantEvents } from "../app/features/access/grant.service";
import { documentService } from "../app/features/documents/document.service";
import { DocumentIngestionProcessor } from "../app/features/ingestion/DocumentIngestionProcessor";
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
const at = new Date();

let documents: FakeModel;
let analyses: FakeModel;
let usage: FakeModel;
let settings: FakeModel;
let jobs: FakeModel;
let agentCalls: string[];
let agentFails: boolean;
let extractedText: string;

const answer = { title: "Stromrechnung", summary: "Rechnung", language: "de", documentType: "invoice", tags: ["strom"], todos: [] };

beforeEach(async () => {
  documents = useFake(documentModel);
  analyses = useFake(documentAnalysisModel);
  usage = useFake(aiUsageModel, new FakeModel([["ownerId", "day"]]));
  settings = useFake(appSettingModel);
  jobs = useFake(processingJobModel);
  useFake(documentFileModel);
  useFake(documentTodoModel);
  useFake(documentSourceModel);
  useFake(pipelineProfileModel);
  useFake(capabilityGrantModel, new FakeModel([["ownerId", "capability"]]));
  const known = useFake(knownAccountModel, new FakeModel([["ownerId"]]));
  await known.create({ ownerId: OWNER, role: "user", name: "", email: "", firstSeenAt: "x", lastSeenAt: "x" });
  agentCalls = [];
  agentFails = false;
  extractedText = "Rechnung Nr. 1, zu zahlen bis 20.12.2026";
  (documentAnalysisService as unknown as { provider: unknown }).provider = {
    analyze: async (input: { extractedText: string }) => {
      agentCalls.push(input.extractedText);
      if (agentFails) throw new Error("agent down");
      return answer;
    }
  };
});

const setLimit = (limit: number, aiProvider = "agent") =>
  settings.docs.length
    ? Object.assign(settings.docs[0]!, { aiDailyLimit: limit, aiProvider })
    : settings.create({ key: "ocr-ai", ocrBridgeUrl: "x", ocrLanguages: ["deu"], aiProvider, aiDailyLimit: limit, aiRaisedDailyLimit: 200 });

const processor = () => {
  const instance = new DocumentIngestionProcessor();
  (instance as unknown as { ocr: unknown }).ocr = {
    extractText: async () => ({
      text: extractedText,
      textPreview: extractedText.slice(0, 20),
      pageCount: 1,
      engine: "test",
      confidence: 1,
      metadata: {},
      warnings: []
    })
  };
  return instance;
};

let createdAt = 0;
const upload = async (): Promise<Document> => {
  const record = await documents.create({
    ownerId: OWNER,
    title: "upload.pdf",
    originalFilename: "upload.pdf",
    sourcePath: "/tmp/upload.pdf",
    tags: [],
    metadata: {},
    status: "processing",
    hasFile: false,
    // Distinct, ordered times so "oldest first" is well defined.
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, createdAt++)).toISOString(),
    updatedAt: "x"
  });
  return { ...(record as unknown as Document), id: record._id };
};

const statusOf = (document: Document) => documents.docs.find((doc) => doc._id === document.id)?.status;
const used = () => (usage.docs[0]?.count as number | undefined) ?? 0;

describe("processing within and over the daily limit", () => {
  test("within the limit the document is analyzed and counted", async () => {
    await setLimit(2);
    const document = await upload();
    await processor().process(document);
    assert.equal(statusOf(document), "imported");
    assert.equal(agentCalls.length, 1);
    assert.equal(used(), 1);
  });

  test("over the limit the text is kept and the document waits, not failed", async () => {
    await setLimit(0);
    const document = await upload();
    await processor().process(document);
    assert.equal(statusOf(document), "waiting_ai");
    assert.equal(agentCalls.length, 0);
    const waiting = analyses.docs[0]!;
    assert.equal(waiting.status, "waiting");
    assert.equal(waiting.fullText, extractedText);
    assert.equal(jobs.docs[0]!.status, "completed");
  });

  test("a failed analysis still counts", async () => {
    await setLimit(5);
    agentFails = true;
    const document = await upload();
    await processor().process(document);
    assert.equal(used(), 1);
    assert.equal(statusOf(document), "needs_review");
  });

  test("with AI turned off nothing counts", async () => {
    await setLimit(5, "mock");
    await processor().process(await upload());
    assert.equal(used(), 0);
    assert.equal(agentCalls.length, 0);
  });

  test("a document without text does not count", async () => {
    await setLimit(5);
    extractedText = "   ";
    await processor().process(await upload());
    assert.equal(used(), 0);
  });
});

test("a restart leaves waiting documents waiting", async () => {
  await setLimit(0);
  const document = await upload();
  await processor().process(document);
  const busy = await upload();
  await documentService.failInterrupted();
  assert.equal(statusOf(document), "waiting_ai");
  assert.equal(analyses.docs.find((doc) => doc.documentId === document.id)?.status, "waiting");
  assert.equal(statusOf(busy), "failed", "a document cut off mid-reading still fails");
});

describe("the waiting worker", () => {
  const parkMany = async (count: number) => {
    await setLimit(0);
    const parked: Document[] = [];
    for (let index = 0; index < count; index += 1) {
      const document = await upload();
      await processor().process(document);
      parked.push(document);
    }
    return parked;
  };

  test("analyzes the oldest waiting documents up to the day's limit; the rest keep waiting", async () => {
    const parked = await parkMany(30);
    await setLimit(20);
    const worker = new WaitingAnalysisWorker(processor());
    assert.equal(await worker.runOnce(() => at), 20);
    const statuses = parked.map(statusOf);
    assert.deepEqual(statuses.slice(0, 20), Array(20).fill("imported"));
    assert.deepEqual(statuses.slice(20), Array(10).fill("waiting_ai"));
    assert.equal(used(), 20);
    // The kept text is what the agent read, and it is not stored afterwards (the profile does not keep it).
    assert.equal(agentCalls[0], extractedText);
    const finished = analyses.docs.find((doc) => doc.documentId === parked[0]!.id)!;
    assert.equal(finished.status, "completed");
    assert.equal(finished.fullText, undefined);
  });

  test("a document deleted while waiting is neither analyzed nor counted", async () => {
    const [kept, deleted] = await parkMany(2);
    await documentService.remove(OWNER, deleted!.id);
    await setLimit(5);
    assert.equal(await new WaitingAnalysisWorker(processor()).runOnce(() => at), 1);
    assert.equal(statusOf(kept!), "imported");
    assert.equal(used(), 1);
  });

  test("a raised limit lets waiting documents go on the same day", async () => {
    const parked = await parkMany(3);
    await setLimit(1);
    const worker = new WaitingAnalysisWorker(processor());
    assert.equal(await worker.runOnce(() => at), 1);
    await setLimit(3);
    assert.equal(await worker.runOnce(() => at), 2);
    assert.deepEqual(parked.map(statusOf), ["imported", "imported", "imported"]);
  });

  test("with AI turned off, waiting documents keep waiting and nothing is counted", async () => {
    const parked = await parkMany(2);
    await setLimit(5, "mock");
    assert.equal(await new WaitingAnalysisWorker(processor()).runOnce(() => at), 0);
    assert.deepEqual(parked.map(statusOf), ["waiting_ai", "waiting_ai"]);
    assert.equal(used(), 0);
    assert.equal(agentCalls.length, 0);
    assert.ok(analyses.docs.every((doc) => doc.status === "waiting" && doc.fullText === extractedText));
  });

  test("a pass that runs past midnight charges each analysis to its own day", async () => {
    await parkMany(2);
    await setLimit(5);
    const times = [new Date("2026-12-07T22:59:59Z"), new Date("2026-12-07T23:00:01Z")];
    let call = 0;
    assert.equal(await new WaitingAnalysisWorker(processor()).runOnce(() => times[Math.min(call++, 1)]!), 2);
    assert.deepEqual(usage.docs.map((doc) => [doc.day, doc.count]).sort(), [["2026-12-07", 1], ["2026-12-08", 1]]);
  });
});

test("the worker runs at start, and once more after grant changes during a run", async () => {
  const worker = new WaitingAnalysisWorker(processor());
  let runs = 0;
  let concurrent = 0;
  let maxConcurrent = 0;
  worker.runOnce = async () => {
    runs += 1;
    concurrent += 1;
    maxConcurrent = Math.max(maxConcurrent, concurrent);
    if (runs === 1) {
      // Two changes while the first run is busy ask for exactly one more run afterwards.
      grantEvents.emit("changed", OWNER);
      grantEvents.emit("changed", OWNER);
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    concurrent -= 1;
    return 0;
  };
  worker.start();
  try {
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(runs, 2);
    assert.equal(maxConcurrent, 1);
    grantEvents.emit("changed", OWNER);
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(runs, 3, "a change after the runs starts a new one");
  } finally {
    worker.stop();
  }
});
