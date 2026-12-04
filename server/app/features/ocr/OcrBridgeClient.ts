import { OcrExtractionResult } from "@avvado/shared";
import { env } from "../../config/env";

const TIMEOUT_MS = 120_000;

export class OcrBridgeClient {
  /** Reads a PDF from its path on the document share, or from the bytes of an upload. */
  async extractText(file: string | Buffer, languageHints: string[] = []): Promise<OcrExtractionResult> {
    try {
      const response =
        typeof file === "string"
          ? await fetch(`${env.OCR_BRIDGE_URL}/extract-text`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ filePath: file, languageHints }),
              signal: AbortSignal.timeout(TIMEOUT_MS)
            })
          : await fetch(`${env.OCR_BRIDGE_URL}/extract-upload`, {
              method: "POST",
              headers: { "Content-Type": "application/pdf" },
              body: new Uint8Array(file),
              signal: AbortSignal.timeout(TIMEOUT_MS)
            });

      if (!response.ok) {
        const message = await response.text().catch(() => "Unknown OCR bridge error");
        throw new Error(`OCR bridge returned ${response.status}: ${message}`);
      }

      return (await response.json()) as OcrExtractionResult;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown OCR bridge network error";
      throw new Error(`Unable to extract text: ${message}`);
    }
  }
}
