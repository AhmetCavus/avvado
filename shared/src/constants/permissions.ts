export const AppPermission = {
  DocumentsRead: "documents.read",
  DocumentsWrite: "documents.write",
  TodosRead: "todos.read",
  TodosWrite: "todos.write",
  CategoriesRead: "categories.read",
  CategoriesWrite: "categories.write",
  ProcessingRead: "processing.read",
  ProcessingWrite: "processing.write"
} as const;

export type AppPermission = (typeof AppPermission)[keyof typeof AppPermission];
