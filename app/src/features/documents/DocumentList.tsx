import { List, ListItem, ListItemText } from "@mui/material";
import { Link } from "react-router-dom";
import type { Document, DocumentStatus } from "@avvado/shared";
import { StatusBadge } from "@/design-system/components/StatusBadge";
import { usePreferences } from "@/lib/preferences";

const STATUS: Record<
  Exclude<DocumentStatus, "waiting_ai">,
  { label: string; color: "default" | "success" | "warning" | "error" | "info" }
> = {
  pending: { label: "Waiting", color: "default" },
  processing: { label: "Reading", color: "info" },
  imported: { label: "Read", color: "success" },
  needs_review: { label: "Needs review", color: "warning" },
  failed: { label: "Failed", color: "error" },
  archived: { label: "Archived", color: "default" }
};

export function DocumentStatusBadge({ status }: { status: DocumentStatus }) {
  const { copy } = usePreferences();
  if (status === "waiting_ai") {
    return <StatusBadge status={copy.workspace.status.waitingAi} color="info" />;
  }
  // A status this site does not know yet, from a newer server, still shows.
  const known = STATUS[status] ?? { label: status, color: "default" as const };
  return <StatusBadge status={known.label} color={known.color} />;
}

export function DocumentList({ documents }: { documents: Document[] }) {
  return (
    <List disablePadding>
      {documents.map((document) => (
        <ListItem key={document.id} divider disableGutters sx={{ gap: 2 }}>
          <ListItemText
            sx={{ overflowWrap: "anywhere" }}
            primary={
              <Link className="link" to={`/documents/${document.id}`}>
                {document.title}
              </Link>
            }
            secondary={[document.documentType, document.tags.join(", "), new Date(document.createdAt).toLocaleDateString()]
              .filter(Boolean)
              .join(" • ")}
          />
          <DocumentStatusBadge status={document.status} />
        </ListItem>
      ))}
    </List>
  );
}
