import { useState } from "react";
import { Alert, Button, Card, CardContent, Chip, CircularProgress, Stack, Typography } from "@mui/material";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import { AvvadoPage } from "@/design-system/components/AvvadoPage";
import { TodoList } from "@/features/todos/TodoList";
import { useLoaded } from "@/lib/useLoaded";
import { usePreferences } from "@/lib/preferences";
import { DocumentStatusBadge } from "./DocumentList";
import { deleteDocument, downloadDocument, fetchDocument } from "./documentsApi";

export function DocumentDetailsPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [actionError, setActionError] = useState("");
  const { copy } = usePreferences();
  const { data, error, notFound, reload } = useLoaded(
    () => fetchDocument(id),
    ({ document }) => document.status === "processing"
  );

  const run = (action: Promise<unknown>, done?: () => void) => {
    setActionError("");
    action.then(done).catch((failure: Error) => setActionError(failure.message));
  };

  // Deleted elsewhere: say so, instead of an error or the last state that was loaded.
  if (notFound) {
    const gone = copy.workspace.documentGone;
    return (
      <AvvadoPage title={gone.title}>
        <Stack spacing={2} alignItems="flex-start">
          <Alert severity="info">{gone.body}</Alert>
          <Button component={RouterLink} to="/documents" variant="contained">
            {gone.back}
          </Button>
        </Stack>
      </AvvadoPage>
    );
  }

  if (!data) {
    return (
      <AvvadoPage title="Document">
        {error ? <Alert severity="error">{error}</Alert> : <CircularProgress />}
      </AvvadoPage>
    );
  }

  const { document, analysis, todos } = data;
  return (
    <AvvadoPage title={document.title} subtitle={document.originalFilename}>
      <Stack spacing={2}>
        {error || actionError ? <Alert severity="error">{error || actionError}</Alert> : null}
        {document.status === "processing" ? <Alert severity="info">avvado is reading this document.</Alert> : null}
        {document.status === "waiting_ai" ? <Alert severity="info">{copy.workspace.waitingAi}</Alert> : null}
        {document.status === "failed" ? (
          <Alert severity="error">This document could not be read. Delete it and add it again.</Alert>
        ) : null}
        {analysis?.status === "empty" ? (
          <Alert severity="warning">No text was found. avvado cannot read scanned pictures yet.</Alert>
        ) : analysis && document.status === "needs_review" ? (
          <Alert severity="warning">The text was read, but there are no suggestions for this document.</Alert>
        ) : null}

        <Card variant="outlined">
          <CardContent>
            <Stack spacing={1.5}>
              <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1}>
                <DocumentStatusBadge status={document.status} />
                {[document.documentType, ...document.tags].filter(Boolean).map((tag) => (
                  <Chip key={tag} size="small" color="primary" variant="outlined" label={tag} />
                ))}
              </Stack>
              {analysis?.summary ? <Typography>{analysis.summary}</Typography> : null}
              {analysis?.summary ? (
                <Typography variant="caption" color="text.secondary">
                  Suggested by an AI model. Check the document before you rely on it.
                </Typography>
              ) : null}
            </Stack>
          </CardContent>
        </Card>

        {todos.length > 0 ? (
          <Card variant="outlined">
            <CardContent>
              <Typography variant="h6">Tasks</Typography>
              <TodoList todos={todos} onChanged={reload} />
            </CardContent>
          </Card>
        ) : null}

        {analysis?.textPreview ? (
          <Card variant="outlined">
            <CardContent>
              <Typography variant="h6">Text</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                {analysis.textPreview}
              </Typography>
            </CardContent>
          </Card>
        ) : null}

        <Stack direction="row" spacing={1}>
          {document.hasFile ? (
            <Button variant="outlined" onClick={() => run(downloadDocument(document))}>
              Download PDF
            </Button>
          ) : null}
          <Button
            color="error"
            variant="outlined"
            onClick={() => {
              if (window.confirm(`Delete “${document.title}” from your archive?`)) {
                run(deleteDocument(document.id), () => navigate("/documents"));
              }
            }}
          >
            Delete
          </Button>
        </Stack>
      </Stack>
    </AvvadoPage>
  );
}
