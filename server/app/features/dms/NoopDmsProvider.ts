import { DmsProvider, DmsProviderResult } from "./DmsProvider";

export class NoopDmsProvider implements DmsProvider {
  async archiveDocument(): Promise<DmsProviderResult> {
    return { message: "No-op DMS provider enabled. No external archive action performed." };
  }
}
