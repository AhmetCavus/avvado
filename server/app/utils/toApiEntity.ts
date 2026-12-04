export function toApiEntity<T extends object>(
  record: (T & { _id?: unknown; id?: unknown }) | null | undefined
): Omit<T, "_id" | "id"> & { id: string } | null {
  if (!record) {
    return null;
  }

  const raw = record;
  const normalizedId =
    typeof raw.id === "string"
      ? raw.id
      : typeof raw._id === "string"
        ? raw._id
        : raw._id
          ? raw._id.toString()
          : "";

  const { _id: _removedId, id: _removedInputId, ...payload } = raw as Record<string, unknown>;
  return {
    ...(payload as Omit<T, "_id" | "id">),
    id: normalizedId
  };
}
