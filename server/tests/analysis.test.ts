import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { AgentError } from "yappio-ai";
import { parseAnswer } from "../app/features/ai/AgentDocumentAnalysisProvider";
import { describeFailure } from "../app/features/ai/DocumentAnalysisService";

const answer = {
  title: "Stromrechnung",
  summary: "Rechnung",
  language: "de",
  documentType: "invoice",
  tags: ["strom"],
  todos: [
    { title: "Bezahlen", description: "", priority: "high", dueDate: "2026-12-20" },
    { title: "Ablegen", description: "", priority: "low", dueDate: "" }
  ]
};

describe("the agent's answer", () => {
  test("keeps due dates and drops empty ones", () => {
    const { todos } = parseAnswer(JSON.stringify(answer));
    assert.equal(todos[0]!.dueDate, "2026-12-20");
    assert.ok(!("dueDate" in todos[1]!));
  });

  test("is rejected when it does not match", () => {
    assert.throws(() => parseAnswer(JSON.stringify({ ...answer, title: "" })));
    assert.throws(() => parseAnswer("not json"));
  });
});

test("a missing agent connection says what to do", () => {
  assert.match(describeFailure(new AgentError("reader", "not-connected", "x")), /connect an agent named "reader"/);
  assert.doesNotMatch(describeFailure(new Error("document text")), /document text/);
});
