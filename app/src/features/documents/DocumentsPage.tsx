import { Alert, CircularProgress, Stack } from "@mui/material";
import { AvvadoPage } from "@/design-system/components/AvvadoPage";
import { EmptyState } from "@/design-system/components/EmptyState";
import { useLoaded } from "@/lib/useLoaded";
import { DocumentList } from "./DocumentList";
import { fetchDocuments } from "./documentsApi";
import { UploadButton } from "./UploadButton";

export function DocumentsPage() {
  const { data, error, reload } = useLoaded(fetchDocuments, ({ items }) =>
    items.some((document) => document.status === "processing")
  );
  return (
    <AvvadoPage title="Documents" subtitle="Your own archive">
      <Stack spacing={3}>
        <UploadButton onUploaded={reload} />
        {error ? <Alert severity="error">{error}</Alert> : null}
        {!data ? (
          error ? null : <CircularProgress />
        ) : data.items.length === 0 ? (
          <EmptyState title="No documents yet" description="Add a PDF and avvado tells you what it is about." />
        ) : (
          <DocumentList documents={data.items} />
        )}
      </Stack>
    </AvvadoPage>
  );
}
