import { AgentError } from "yappio-ai";
import { logger } from "../../utils/logger";
import { settingsService } from "../settings/settings.service";
import { AgentDocumentAnalysisProvider } from "./AgentDocumentAnalysisProvider";
import type {
  AiDocumentAnalysisInput,
  AiDocumentAnalysisProvider,
  AiDocumentAnalysisResult
} from "./AiDocumentAnalysisProvider";

export type AnalysisOutcome =
  | { status: "off" }
  | { status: "done"; result: AiDocumentAnalysisResult }
  | { status: "failed"; reason: string };

/** What the operator can do about a failed analysis; never contains document text. */
export function describeFailure(error: unknown): string {
  if (!(error instanceof AgentError)) {
    return "AI analysis failed: the agent's answer could not be used.";
  }
  if (error.kind === "not-connected") {
    return `AI analysis skipped: connect an agent named "${error.agent}" to avvado in Yappai Host.`;
  }
  return `AI analysis failed: the agent "${error.agent}" reported "${error.kind}".`;
}

export class DocumentAnalysisService {
  constructor(private readonly provider: AiDocumentAnalysisProvider = new AgentDocumentAnalysisProvider()) {}

  /** Whether documents are read by the agent at all; with AI off, avvado only extracts text. */
  async isEnabled(): Promise<boolean> {
    const { aiProvider } = await settingsService.getSettings();
    return aiProvider === "agent";
  }

  /** Never throws: a document whose text was read is kept even without suggestions. */
  async analyze(input: AiDocumentAnalysisInput): Promise<AnalysisOutcome> {
    try {
      const { aiProvider } = await settingsService.getSettings();
      if (aiProvider !== "agent") {
        return { status: "off" };
      }
      return { status: "done", result: await this.provider.analyze(input) };
    } catch (error) {
      const reason = describeFailure(error);
      logger.warn(reason);
      return { status: "failed", reason };
    }
  }
}

export const documentAnalysisService = new DocumentAnalysisService();
