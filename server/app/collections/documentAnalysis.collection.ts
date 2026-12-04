import { Collection, createInMemoryCollection } from "../utils/inMemoryStore";
import { DocumentAnalysis } from "@avvado/shared";

export const documentAnalysisCollection: Collection<DocumentAnalysis> =
  createInMemoryCollection<DocumentAnalysis>([]);
