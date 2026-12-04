import { useEffect, useState } from "react";
import { Alert, Button, CircularProgress, List, ListItem, ListItemText, Stack } from "@mui/material";
import type { DocumentSource, ProcessingJob } from "@avvado/shared";
import { Link } from "react-router-dom";
import { EmptyState } from "@/design-system/components/EmptyState";
import { ProcessingStatusBadge } from "@/design-system/components/ProcessingStatusBadge";
import { AvvadoPage } from "@/design-system/components/AvvadoPage";
import { fetchDocumentSources } from "@/features/document-sources/documentSourcesApi";
import { clearCompletedJobs, deleteProcessingJob, fetchProcessingJobs } from "./processingApi";

const ocrStatusLabel = (job: ProcessingJob) => {
  if (!job.ocrStatus) {
    return "OCR not started";
  }
  const warnings = job.warnings?.length ? ` • ${job.warnings.length} warning(s)` : "";
  return `${job.ocrStatus}${warnings}`;
};

export function ProcessingJobsPage() {
  const [jobs, setJobs] = useState<ProcessingJob[]>([]);
  const [sources, setSources] = useState<Record<string, DocumentSource>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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

  const removeJob = async (id: string) => {
    setError("");
    try {
      await deleteProcessingJob(id);
      setNotice("Processing job removed.");
      await loadData();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Unable to remove processing job.");
    }
  };

  const clearCompleted = async () => {
    setError("");
    try {
      const result = await clearCompletedJobs();
      setNotice(`Removed ${result.deleted} completed jobs.`);
      await loadData();
    } catch (clearError) {
      setError(clearError instanceof Error ? clearError.message : "Unable to clear completed jobs.");
    }
  };

  return (
    <AvvadoPage title="Processing queue" subtitle="Review OCR extraction jobs and results">
      <Stack spacing={2}>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" onClick={loadData} disabled={loading}>
            Refresh
          </Button>
          <Button variant="contained" onClick={clearCompleted} disabled={loading}>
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
                    <Button size="small" color="error" onClick={() => removeJob(job.id)}>
                      Delete
                    </Button>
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
    </AvvadoPage>
  );
}
