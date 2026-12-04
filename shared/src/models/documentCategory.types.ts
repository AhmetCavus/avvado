export type DocumentCategory = {
  id: string;
  key: string;
  label: string;
  folderName: string;
  scanInboxPath: string;
  importPath?: string;
  documentType?: string;
  cabinet?: string;
  baseTags: string[];
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}
