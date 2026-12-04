import { stat } from "node:fs/promises";

export async function waitForStableFile(filePath: string, attempts = 8, stableDelayMs = 1000) {
  let previousSize = -1;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const stats = await stat(filePath);
    const currentSize = stats.size;
    if (currentSize === previousSize && currentSize > 0) {
      return;
    }
    previousSize = currentSize;
    await new Promise((resolve) => setTimeout(resolve, stableDelayMs));
  }

  throw new Error(`File ${filePath} did not stabilize within ${attempts * stableDelayMs}ms`);
}
