import { Document } from "../models/document.types";
import { DocumentAnalysis } from "../models/documentAnalysis.types";
import { DocumentTodo } from "../models/documentTodo.types";

export interface DocumentListResponse {
  items: Document[];
  total: number;
}

export interface DocumentDetailResponse {
  document: Document;
  analysis: DocumentAnalysis | null;
  todos: DocumentTodo[];
}
