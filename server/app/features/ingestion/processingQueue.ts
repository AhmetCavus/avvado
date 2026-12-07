import { logger } from "../../utils/logger";

/** Documents are read one after the other, so a burst of uploads or waiting analyses does not overload the agent. */
let queue: Promise<void> = Promise.resolve();

export function enqueueProcessing(label: string, task: () => Promise<void>): Promise<void> {
  const run = queue.then(task).catch((error) =>
    logger.error(`${label} failed`, error instanceof Error ? error.message : "unknown")
  );
  queue = run;
  return run;
}
