import type { OnboardingSourceInput } from "@avvado/shared";
import { isSmbPath } from "./smbPath.service";

export type SourcePathMode = "local" | "smb";

const safePath = (value?: string) => (value ?? "").trim();

const buildFallbackKey = (source: OnboardingSourceInput, index: number) => {
  const fallback = safePath(source.key) || safePath(source.label) || safePath(source.inputPath) || `Source ${index + 1}`;
  const normalized = fallback
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");

  return normalized || `source_${index + 1}`;
};

const normalizeMode = (pathMode?: string, inputPath?: string): SourcePathMode => {
  return pathMode === "smb" || isSmbPath(inputPath) ? "smb" : "local";
};

export function isSmbSource(source: { pathMode?: string; inputPath?: string }) {
  const mode = normalizeMode(source.pathMode, source.inputPath);
  return mode === "smb" || isSmbPath(source.inputPath);
}

export const normalizeSourceForStorage = (source: OnboardingSourceInput, index: number) => {
  const pathMode: SourcePathMode = normalizeMode(source.pathMode, source.inputPath);
  const generatedKey = buildFallbackKey(source, index);
  const label = safePath(source.label) || safePath(source.key) || safePath(source.inputPath) || `Source ${index + 1}`;

  return {
    ...source,
    label,
    key: generatedKey,
    pathMode,
    inputPath: safePath(source.inputPath),
    exportPath: safePath(source.exportPath),
    errorPath: safePath(source.errorPath) || undefined,
    processedPath: safePath(source.processedPath) || undefined,
    documentType: safePath(source.documentType) || undefined,
    cabinet: safePath(source.cabinet) || undefined,
    baseTags: (source.baseTags ?? []).filter(Boolean),
    enabled: source.enabled ?? true,
    smbUsername: source.smbUsername ? safePath(source.smbUsername) : undefined,
    smbPassword: source.smbPassword ? source.smbPassword : undefined
  };
};
