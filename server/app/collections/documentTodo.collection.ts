import { Collection, createInMemoryCollection } from "../utils/inMemoryStore";
import { DocumentTodo } from "@avvado/shared";

export const todoCollection: Collection<DocumentTodo> = createInMemoryCollection<DocumentTodo>([]);
