import { DocumentSource } from "@avvado/shared";
import { extname, basename } from "node:path";
import { existsSync } from "node:fs";

export function sanitizeFilename(rawName: string) {
  const withoutDirectory = rawName.replace(/\\|\//g, "_");
  const noInvalidWindowsChars = withoutDirectory.replace(/[<>:"/\\|?*]/g, "_");
  const noControls = noInvalidWindowsChars.replace(/[\x00-\x1f\x7f]/g, "");
  return noControls;
}

export function buildGeneratedFilename(category: DocumentSource, originalFilename: string) {
  const date = new Date().toISOString().slice(0, 10);
  const baseOriginal = sanitizeFilename(basename(originalFilename, extname(originalFilename)) || "document");
  const topic = baseOriginal.slice(0, 64);
  const categoryLabel = sanitizeFilename(category.label).replace(/\s+/g, "_");
  return `${date}_${categoryLabel}_${topic}.pdf`;
}

export function makeUniqueFilename(folderPath: string, filename: string) {
  if (!existsSync(folderPath)) {
    return filename;
  }

  const withPath = `${folderPath}/${filename}`;
  if (!existsSync(withPath)) {
    return filename;
  }

  const ext = extname(filename);
  const nameOnly = filename.slice(0, filename.length - ext.length);
  let suffix = 1;
  while (suffix < 1000) {
    const candidate = `${nameOnly} (${suffix})${ext}`;
    if (!existsSync(`${folderPath}/${candidate}`)) {
      return candidate;
    }
    suffix += 1;
  }
  return `${nameOnly}-retry${Date.now()}${ext}`;
}
