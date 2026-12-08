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

/**
 * What an operator can give to a single account in avvado. Operator-only features (local server paths, the queue,
 * the settings, the SMB host allowlist and granting itself) are deliberately not in this list.
 */
export const GrantableCapabilities = ["smb.sources", "ai.raised"] as const;
export type GrantableCapability = (typeof GrantableCapabilities)[number];

export const isGrantableCapability = (value: unknown): value is GrantableCapability =>
  typeof value === "string" && (GrantableCapabilities as readonly string[]).includes(value);
