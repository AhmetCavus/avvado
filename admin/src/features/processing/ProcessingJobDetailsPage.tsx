import { useCallback, useEffect, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ReplayOutlined from "@mui/icons-material/ReplayOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import { useNavigate, useParams } from "react-router-dom";
import type { DocumentAnalysis, ProcessingJobDetailResponse } from "@avvado/shared";
import { EmptyState } from "@/design-system/components/EmptyState";
import { ProcessingStatusBadge } from "@/design-system/components/ProcessingStatusBadge";
import { AvvadoPage } from "@/design-system/components/AvvadoPage";
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog";
import { deleteDocument, getProcessingJob, runJobAgain } from "./processingApi";
import { DELETE_DOCUMENT_CONSEQUENCES, jobName } from "./processingCopy";

/** How often the page asks for news while the job is queued or being read. */
const POLL_MS = 3000;

const metadataEntries = (analysis?: DocumentAnalysis | null) =>
  Object.entries(analysis?.metadata ?? {}).filter(([, value]) => value !== undefined && value !== null && value !== "");

export function ProcessingJobDetailsPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<ProcessingJobDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [starting, setStarting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    try {
      setDetail(await getProcessingJob(id));
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load processing job details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const inProgress = detail?.job.status === "pending" || detail?.job.status === "running";
  useEffect(() => {
    if (!inProgress) {
      return;
    }
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [inProgress, load]);

  const runAgain = async () => {
    setActionError("");
    setStarting(true);
    try {
      const job = await runJobAgain(id);
      setDetail((current) => (current ? { ...current, job } : current));
    } catch (runError) {
      setActionError(runError instanceof Error ? runError.message : "The document could not be read again.");
    } finally {
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <AvvadoPage title="Processing job review" subtitle="Inspect OCR extraction details">
        <CircularProgress />
      </AvvadoPage>
    );
  }

  if (error) {
    return (
      <AvvadoPage title="Processing job review" subtitle="Inspect OCR extraction details">
        <Alert severity="error">{error}</Alert>
      </AvvadoPage>
    );
  }

  if (!detail) {
    return (
      <AvvadoPage title="Processing job review" subtitle="Inspect OCR extraction details">
        <EmptyState title="Job not found" description="The requested processing job is missing or no longer available." />
      </AvvadoPage>
    );
  }

  const { job, analysis, documentExists } = detail;
  const runAgainBlocked = !documentExists
    ? "The document was deleted, so it cannot be read again."
    : inProgress
      ? "The document is being read. The result appears here when it is done."
      : "";
  const hasFullText = Boolean(analysis?.fullTextStored && analysis?.fullText);
  const hasEmptyText = analysis?.status === "empty";

  return (
    <AvvadoPage title="Processing job review" subtitle={job.fileName ?? job.filePath ?? job.type}>
      <Stack spacing={2}>
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
          <Button
            variant="contained"
            startIcon={starting || inProgress ? <CircularProgress size={16} color="inherit" /> : <ReplayOutlined />}
            onClick={runAgain}
            disabled={Boolean(runAgainBlocked) || starting}
          >
            Run again
          </Button>
          {documentExists ? (
            <Button color="error" startIcon={<DeleteOutlined />} onClick={() => setConfirmDelete(true)}>
              Delete document
            </Button>
          ) : null}
          {runAgainBlocked ? (
            <Typography variant="body2" color="text.secondary">
              {runAgainBlocked}
            </Typography>
          ) : null}
        </Stack>
        {actionError ? (
          <Alert severity="error" onClose={() => setActionError("")}>
            {actionError}
          </Alert>
        ) : null}
        {hasEmptyText ? (
          <Alert severity="warning">
            No native PDF text was found. This document may require image OCR/Tesseract in a later step.
          </Alert>
        ) : null}
        {job.errorMessage ? <Alert severity="error">{job.errorMessage}</Alert> : null}
        {job.warnings?.length ? (
          <Alert severity="warning">{job.warnings.join(" ")}</Alert>
        ) : null}

        {analysis?.suggestedTitle ? (
          <Card variant="outlined">
            <CardContent>
              <Stack spacing={1.5}>
                <Typography variant="h6">{analysis.suggestedTitle}</Typography>
                <Typography>{analysis.summary}</Typography>
                <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1}>
                  {analysis.suggestedTags.map((tag) => (
                    <Chip key={tag} size="small" color="primary" variant="outlined" label={tag} />
                  ))}
                </Stack>
                {analysis.suggestedTodos.map((todo) => (
                  <Alert key={todo.title} severity="warning" icon={false}>
                    <strong>{todo.title}</strong>
                    {todo.dueDate ? ` · due ${new Date(todo.dueDate).toLocaleDateString()}` : ""}
                    {todo.description ? <div>{todo.description}</div> : null}
                  </Alert>
                ))}
                <Typography variant="caption" color="text.secondary">
                  Suggested by your agent. Check the document before you rely on it.
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        ) : null}

        <Card variant="outlined">
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="h6">Job</Typography>
              <Stack direction="row" spacing={1}>
                <ProcessingStatusBadge status={job.status} />
                {job.ocrStatus ? <ProcessingStatusBadge status={job.ocrStatus} /> : null}
              </Stack>
              <Typography variant="body2"><strong>File</strong>: {job.fileName ?? job.filePath ?? "Unknown file"}</Typography>
              {job.filePath ? <Typography variant="body2"><strong>Path</strong>: {job.filePath}</Typography> : null}
              {job.engine ? <Typography variant="body2"><strong>OCR engine</strong>: {job.engine}</Typography> : null}
              {typeof job.pageCount === "number" ? <Typography variant="body2"><strong>Page count</strong>: {job.pageCount}</Typography> : null}
              {analysis?.confidence !== undefined ? <Typography variant="body2"><strong>Confidence</strong>: {analysis.confidence}</Typography> : null}
            </Stack>
          </CardContent>
        </Card>

        {!analysis ? (
          <EmptyState title="No OCR analysis yet" description="This job does not have a linked OCR analysis record." />
        ) : (
          <>
            <Card variant="outlined">
              <CardContent>
                <Stack spacing={1.5}>
                  <Typography variant="h6">OCR preview</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {analysis.textPreview || "No OCR preview was produced."}
                  </Typography>
                  {!hasFullText ? (
                    <Alert severity="info">
                      Full OCR text was not stored. Enable full text storage in pipeline settings if needed.
                    </Alert>
                  ) : null}
                </Stack>
              </CardContent>
            </Card>

            {hasFullText ? (
              <Accordion>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography>Full extracted text</Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <Typography component="pre" sx={{ whiteSpace: "pre-wrap", fontFamily: "inherit", m: 0 }}>
                    {analysis.fullText}
                  </Typography>
                </AccordionDetails>
              </Accordion>
            ) : null}

            <Card variant="outlined">
              <CardContent>
                <Stack spacing={1.5}>
                  <Typography variant="h6">Metadata</Typography>
                  {metadataEntries(analysis).length === 0 ? (
                    <Typography color="text.secondary">No PDF metadata available.</Typography>
                  ) : (
                    metadataEntries(analysis).map(([key, value]) => (
                      <Typography key={key} variant="body2"><strong>{key}</strong>: {String(value)}</Typography>
                    ))
                  )}
                </Stack>
              </CardContent>
            </Card>
          </>
        )}

        <Card variant="outlined">
          <CardContent>
            <Typography variant="h6" gutterBottom>Logs</Typography>
            {job.logs.length === 0 ? (
              <Typography color="text.secondary">No job logs recorded.</Typography>
            ) : (
              <List disablePadding>
                {job.logs.map((entry, index) => (
                  <div key={`${entry}-${index}`}>
                    <ListItem disableGutters>
                      <ListItemText primary={entry} />
                    </ListItem>
                    {index < job.logs.length - 1 ? <Divider /> : null}
                  </div>
                ))}
              </List>
            )}
          </CardContent>
        </Card>
      </Stack>
      <ConfirmDialog
        open={confirmDelete}
        title="Delete document?"
        body={<>This deletes <strong>{jobName(job)}</strong> from the archive.</>}
        consequences={DELETE_DOCUMENT_CONSEQUENCES}
        confirmLabel="Delete document"
        onConfirm={async () => {
          await deleteDocument(job.documentId!);
          navigate("/processing", { state: { notice: `${jobName(job)} was deleted.` } });
        }}
        onClose={() => setConfirmDelete(false)}
      />
    </AvvadoPage>
  );
}
