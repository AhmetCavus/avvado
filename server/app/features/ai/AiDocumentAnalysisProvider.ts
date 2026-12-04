import type { SuggestedTodo } from "@avvado/shared";

export interface AiDocumentAnalysisInput {
  extractedText: string;
  originalFilename: string;
  documentType?: string;
  cabinet?: string;
  baseTags?: string[];
}

/** Suggestions only: a person decides what becomes part of the document record. */
export interface AiDocumentAnalysisResult {
  title: string;
  summary: string;
  language: string;
  documentType: string;
  tags: string[];
  todos: SuggestedTodo[];
}

export interface AiDocumentAnalysisProvider {
  analyze(input: AiDocumentAnalysisInput): Promise<AiDocumentAnalysisResult>;
}
