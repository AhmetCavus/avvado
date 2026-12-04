import { Collection, createInMemoryCollection } from "../utils/inMemoryStore";
import { DocumentCategory } from "@avvado/shared";

export const categoryCollection: Collection<DocumentCategory> = createInMemoryCollection<DocumentCategory>([]);
