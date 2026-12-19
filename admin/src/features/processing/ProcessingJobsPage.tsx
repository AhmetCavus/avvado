import { useEffect, useRef, useState } from "react";
import { Alert, Button, CircularProgress, List, ListItem, ListItemText, Stack } from "@mui/material";
import type { DocumentSource, ProcessingJob, ProcessingJobListItem } from "@avvado/shared";
import { Link, useLocation } from "react-router-dom";
import { EmptyState } from "@/design-system/components/EmptyState";
import { ProcessingStatusBadge } from "@/design-system/components/ProcessingStatusBadge";
import { AvvadoPage } from "@/design-system/components/AvvadoPage";
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog";
import { fetchDocumentSources } from "@/features/document-sources/documentSourcesApi";
import { clearCompletedJobs, deleteDocument, deleteProcessingJob, fetchProcessingJobs } from "./processingApi";
import { DELETE_DOCUMENT_CONSEQUENCES, jobName } from "./processingCopy";

type Pending =
  | { kind: "remove"; job: ProcessingJobListItem }
  | { kind: "delete"; job: ProcessingJobListItem }
  | { kind: "clear"; count: number };

const isFinished = (job: ProcessingJob) => job.status === "completed" || job.status === "skipped";

const ocrStatusLabel = (job: ProcessingJob) => {
  if (!job.ocrStatus) {
    return "OCR not started";
  }
  const warnings = job.warnings?.length ? ` • ${job.warnings.length} warning(s)` : "";
  return `${job.ocrStatus}${warnings}`;
};

export function ProcessingJobsPage() {
  const [jobs, setJobs] = useState<ProcessingJobListItem[]>([]);
  const [sources, setSources] = useState<Record<string, DocumentSource>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const location = useLocation();
  // A deletion on the review page comes back here with its confirmation.
  const [notice, setNotice] = useState(() => (location.state as { notice?: string } | null)?.notice ?? "");
  const [pending, setPending] = useState<Pending | null>(null);

  const loadData = async () => {
    const [jobResponse, sourceResponse] = await Promise.all([fetchProcessingJobs(), fetchDocumentSources()]);
    setJobs(jobResponse.items);
    setSources(
      Object.fromEntries(sourceResponse.items.map((source) => [source.id, source]))
    );
  };

  useEffect(() => {
    let active = true;
    Promise.all([fetchProcessingJobs(), fetchDocumentSources()])
      .then(([jobResponse, sourceResponse]) => {
        if (!active) {
          return;
        }
        setJobs(jobResponse.items);
        setSources(Object.fromEntries(sourceResponse.items.map((source) => [source.id, source])));
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load processing jobs.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const removeJob = async (job: ProcessingJobListItem) => {
    await deleteProcessingJob(job.id);
    setNotice(`${jobName(job)} was removed from the queue. The document stays in the archive.`);
    await loadData();
  };

  const removeDocument = async (job: ProcessingJobListItem) => {
    await deleteDocument(job.documentId!);
    setNotice(`${jobName(job)} was deleted.`);
    await loadData();
  };

  const clearCompleted = async () => {
    const result = await clearCompletedJobs();
    setNotice(`Removed ${result.deleted} completed jobs from the queue. Their documents stay in the archive.`);
    await loadData();
  };

  const finishedCount = jobs.filter(isFinished).length;

  const dialog = (() => {
    if (!pending) {
      return null;
    }
    if (pending.kind === "delete") {
      return {
        title: "Delete document?",
        body: <>This deletes <strong>{jobName(pending.job)}</strong> from the archive.</>,
        consequences: DELETE_DOCUMENT_CONSEQUENCES,
        confirmLabel: "Delete document",
        run: () => removeDocument(pending.job)
      };
    }
    if (pending.kind === "remove") {
      return {
        title: "Remove from queue?",
        body: <>This removes the job for <strong>{jobName(pending.job)}</strong> from the queue.</>,
        consequences: ["The document, its analysis and its to-dos stay in the archive."],
        confirmLabel: "Remove from queue",
        run: () => removeJob(pending.job)
      };
    }
    return {
      title: "Clear completed jobs?",
      body: <>This removes {pending.count === 1 ? "1 completed job" : `${pending.count} completed jobs`} from the queue.</>,
      consequences: ["Their documents, analyses and to-dos stay in the archive."],
      confirmLabel: "Clear completed",
      run: clearCompleted
    };
  })();
  // Keeps the text while the dialog fades out after closing.
  const shown = useRef(dialog);
  if (dialog) {
    shown.current = dialog;
  }
  const visible = dialog ?? shown.current;

  return (
    <AvvadoPage title="Processing queue" subtitle="Review OCR extraction jobs and results">
      <Stack spacing={2}>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" onClick={loadData} disabled={loading}>
            Refresh
          </Button>
          <Button
            variant="contained"
            onClick={() => setPending({ kind: "clear", count: finishedCount })}
            disabled={loading || finishedCount === 0}
          >
            Clear completed
          </Button>
        </Stack>

        {error ? <Alert severity="error">{error}</Alert> : null}
        {notice ? <Alert severity="success" onClose={() => setNotice("")}>{notice}</Alert> : null}

        {loading ? (
          <CircularProgress />
        ) : jobs.length === 0 ? (
          <EmptyState title="No processing jobs" description="New OCR jobs will appear here after the next PDF is detected." />
        ) : (
          <List>
            {jobs.map((job) => (
              <ListItem
                key={job.id}
                divider
                secondaryAction={
                  <Stack direction="row" spacing={1} alignItems="center">
                    <ProcessingStatusBadge status={job.status} />
                    <Button component={Link} to={`/processing/${job.id}`} size="small" variant="outlined">
                      Review
                    </Button>
                    <Button size="small" onClick={() => setPending({ kind: "remove", job })}>
                      Remove from queue
                    </Button>
                    {job.documentExists ? (
                      <Button size="small" color="error" onClick={() => setPending({ kind: "delete", job })}>
                        Delete document
                      </Button>
                    ) : null}
                  </Stack>
                }
              >
                <ListItemText
                  primary={job.fileName ?? job.filePath ?? job.type}
                  secondary={[
                    sources[job.sourceId ?? ""]?.label ?? job.sourceId ?? "Upload",
                    `OCR: ${ocrStatusLabel(job)}`,
                    job.engine ? `Engine: ${job.engine}` : undefined,
                    typeof job.pageCount === "number" ? `Pages: ${job.pageCount}` : undefined,
                    job.detectedAt ? new Date(job.detectedAt).toLocaleString() : new Date(job.createdAt).toLocaleString()
                  ].filter(Boolean).join(" • ")}
                />
              </ListItem>
            ))}
          </List>
        )}
      </Stack>
      <ConfirmDialog
        open={dialog !== null}
        title={visible?.title ?? ""}
        body={visible?.body}
        consequences={visible?.consequences}
        confirmLabel={visible?.confirmLabel ?? ""}
        onConfirm={async () => {
          setError("");
          await dialog?.run();
        }}
        onClose={() => setPending(null)}
      />
    </AvvadoPage>
  );
}
