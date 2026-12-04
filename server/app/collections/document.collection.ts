import { Collection, createInMemoryCollection } from "../utils/inMemoryStore";
import { Document } from "@avvado/shared";

export const documentCollection: Collection<Document> = createInMemoryCollection<Document>([]);
