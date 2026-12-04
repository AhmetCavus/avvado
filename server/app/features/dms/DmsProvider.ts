export interface DmsProviderResult {
  externalId?: string;
  message?: string;
}

export interface DmsProvider {
  archiveDocument(input: {
    documentId: string;
    filePath?: string;
    metadata: Record<string, unknown>;
  }): Promise<DmsProviderResult>;
}
