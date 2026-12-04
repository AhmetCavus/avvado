import { Collection, createInMemoryCollection } from "../utils/inMemoryStore";
import { ProcessingJob } from "@avvado/shared";

export const processingJobCollection: Collection<ProcessingJob> =
  createInMemoryCollection<ProcessingJob>([]);
