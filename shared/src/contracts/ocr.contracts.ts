export interface OcrExtractionMetadata {
  title?: string;
  author?: string;
  creator?: string;
  producer?: string;
  creationDate?: string;
  modDate?: string;
}

export interface OcrExtractionResult {
  text: string;
  textPreview: string;
  pageCount: number;
  engine: string;
  confidence: number;
  metadata: OcrExtractionMetadata;
  warnings: string[];
}
