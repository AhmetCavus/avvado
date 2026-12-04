import { DocumentTodo } from "../models/documentTodo.types";

export interface TodoUpdateInput {
  status: DocumentTodo["status"];
}

export interface TodoListResponse {
  items: DocumentTodo[];
  total: number;
}
