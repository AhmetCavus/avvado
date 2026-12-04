export interface AppSetup {
  id: string;
  key: string;
  setupCompleted: boolean;
  completedAt?: string;
  version: number;
  ingestionEnabled: boolean;
  documentRoot?: string;
  createdAt: string;
  updatedAt: string;
}
