import type { OnboardingSourceInput } from "@avvado/shared";
import type { SourceDraft } from "../onboardingTypes";

export type SourcePathMode = "local" | "smb";

export interface SourceDraftPayloadSource extends SourceDraft {
  pathMode: SourcePathMode;
}

const clean = (value: string) => value.trim();

const defaultSourceName = (source: SourceDraft, index: number) =>
  source.label?.trim() || source.key?.trim() || source.inputPath?.trim() || `Source ${index + 1}`;

const createSourceKey = () => `source_${Date.now().toString(36)}_${Math.floor(Math.random() * 9999)}`;

export const createSourceDraft = (): SourceDraftPayloadSource => ({
  label: "",
  key: createSourceKey(),
  inputPath: "",
  exportPath: "",
  errorPath: "",
  processedPath: "",
  documentType: "",
  cabinet: "",
  baseTags: [],
  enabled: true,
  pipelineProfileId: undefined,
  pathMode: "local"
});

export const getDisplayLabel = (source: SourceDraft, index: number) => defaultSourceName(source, index);

export const prepareSourcePayload = (
  source: SourceDraft,
  index: number,
): OnboardingSourceInput => {
  const fallback = defaultSourceName(source, index);
  const normalizedLabel = clean(fallback);
  const normalizedKeySource = clean(source.key || `source-${index + 1}`);

  return {
    ...source,
    label: normalizedLabel || `Source ${index + 1}`,
    key: normalizedKeySource || `source_${index + 1}`,
    inputPath: clean(source.inputPath),
    exportPath: clean(source.exportPath),
    errorPath: source.errorPath ? clean(source.errorPath) : undefined,
    processedPath: source.processedPath ? clean(source.processedPath) : undefined,
    baseTags: (source.baseTags ?? []).filter(Boolean),
    enabled: source.enabled ?? true,
    pathMode: source.pathMode === "smb" ? "smb" : "local"
  };
};
