import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography
} from "@mui/material";
import type {
  DocumentSource,
  DocumentSourcePathStatus,
  DocumentSourcePathTestResponse,
  DocumentSourceUpsertInput
} from "@avvado/shared";
import { EmptyState } from "@/design-system/components/EmptyState";
import { AvvadoPage } from "@/design-system/components/AvvadoPage";
import {
  createDocumentSource,
  deleteDocumentSource,
  fetchDocumentSources,
  setDocumentSourceMonitoring,
  testDocumentSourcePaths,
  updateDocumentSource
} from "./documentSourcesApi";

type FormState = {
  id?: string;
  label: string;
  key: string;
  inputPath: string;
  exportPath: string;
  errorPath: string;
  processedPath: string;
  documentType: string;
  cabinet: string;
  baseTags: string;
  enabled: boolean;
  monitoringEnabled: boolean;
  pathMode: "local" | "smb";
};

const emptyFormState: FormState = {
  label: "",
  key: "",
  inputPath: "",
  exportPath: "",
  errorPath: "",
  processedPath: "",
  documentType: "",
  cabinet: "",
  baseTags: "",
  enabled: true,
  monitoringEnabled: false,
  pathMode: "local"
};

const parseTags = (value: string) =>
  value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

const toPayload = (formState: FormState): DocumentSourceUpsertInput => ({
  label: formState.label,
  key: formState.key || undefined,
  inputPath: formState.inputPath,
  exportPath: formState.exportPath,
  errorPath: formState.errorPath || undefined,
  processedPath: formState.processedPath || undefined,
  documentType: formState.documentType || undefined,
  cabinet: formState.cabinet || undefined,
  baseTags: parseTags(formState.baseTags),
  enabled: formState.enabled,
  monitoringEnabled: formState.monitoringEnabled,
  pathMode: formState.pathMode
});

const toFormState = (source: DocumentSource): FormState => ({
  id: source.id,
  label: source.label,
  key: source.key,
  inputPath: source.inputPath,
  exportPath: source.exportPath,
  errorPath: source.errorPath ?? "",
  processedPath: source.processedPath ?? "",
  documentType: source.documentType ?? "",
  cabinet: source.cabinet ?? "",
  baseTags: source.baseTags.join(", "),
  enabled: source.enabled,
  monitoringEnabled: source.monitoringEnabled ?? false,
  pathMode: source.pathMode ?? "local"
});

const pathEntries = (result?: DocumentSourcePathTestResponse) =>
  result
    ? [
        ["Input path", result.inputPath],
        ["Export path", result.exportPath],
        ["Error path", result.errorPath],
        ["Processed path", result.processedPath]
      ].filter((entry): entry is [string, DocumentSourcePathStatus] => Boolean(entry[1]))
    : [];

export function DocumentSourcesPage() {
  const [sources, setSources] = useState<DocumentSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formState, setFormState] = useState<FormState>(emptyFormState);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pathTests, setPathTests] = useState<Record<string, DocumentSourcePathTestResponse>>({});
  const [busySourceId, setBusySourceId] = useState<string | null>(null);

  const loadSources = async () => {
    const response = await fetchDocumentSources();
    setSources(response.items);
  };

  useEffect(() => {
    let active = true;
    fetchDocumentSources()
      .then((response) => {
        if (active) {
          setSources(response.items);
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load document sources.");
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

  const openCreateDialog = () => {
    setFormState(emptyFormState);
    setDialogOpen(true);
    setError("");
  };

  const openEditDialog = (source: DocumentSource) => {
    setFormState(toFormState(source));
    setDialogOpen(true);
    setError("");
  };

  const closeDialog = () => {
    if (saving) {
      return;
    }
    setDialogOpen(false);
    setFormState(emptyFormState);
  };

  const saveSource = async () => {
    setSaving(true);
    setError("");
    try {
      if (formState.id) {
        await updateDocumentSource(formState.id, toPayload(formState));
        setNotice("Document source updated.");
      } else {
        await createDocumentSource(toPayload(formState));
        setNotice("Document source created.");
      }
      await loadSources();
      setDialogOpen(false);
      setFormState(emptyFormState);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save document source.");
    } finally {
      setSaving(false);
    }
  };

  const removeSource = async (source: DocumentSource) => {
    setBusySourceId(source.id);
    setError("");
    try {
      await deleteDocumentSource(source.id);
      setNotice("Document source deleted.");
      await loadSources();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete document source.");
    } finally {
      setBusySourceId(null);
    }
  };

  const toggleMonitoring = async (source: DocumentSource) => {
    setBusySourceId(source.id);
    setError("");
    try {
      await setDocumentSourceMonitoring(source.id, !(source.monitoringEnabled ?? false));
      setNotice(source.monitoringEnabled ? "Monitoring disabled." : "Monitoring enabled.");
      await loadSources();
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : "Unable to change monitoring state.");
    } finally {
      setBusySourceId(null);
    }
  };

  const runPathTest = async (source: DocumentSource) => {
    setBusySourceId(source.id);
    setError("");
    try {
      const result = await testDocumentSourcePaths(source.id);
      setPathTests((current) => ({ ...current, [source.id]: result }));
      setNotice("Path check finished.");
    } catch (testError) {
      setError(testError instanceof Error ? testError.message : "Unable to test paths.");
    } finally {
      setBusySourceId(null);
    }
  };

  return (
    <AvvadoPage title="Document Sources" subtitle="Manage monitored folders and path connectivity">
      <Stack spacing={3}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Typography color="text.secondary">
            Sources created during onboarding appear here and can be edited any time.
          </Typography>
          <Button variant="contained" onClick={openCreateDialog}>
            Add source
          </Button>
        </Box>

        {error ? <Alert severity="error">{error}</Alert> : null}
        {notice ? <Alert severity="success" onClose={() => setNotice("")}>{notice}</Alert> : null}

        {loading ? (
          <CircularProgress />
        ) : sources.length === 0 ? (
          <EmptyState
            title="No document sources yet"
            description="Create the first source to start testing paths and folder monitoring."
          />
        ) : (
          <Grid container spacing={2}>
            {sources.map((source) => (
              <Grid item xs={12} md={6} key={source.id}>
                <Card variant="outlined">
                  <CardContent>
                    <Stack spacing={2}>
                      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, alignItems: "flex-start" }}>
                        <Box>
                          <Typography variant="h6">{source.label}</Typography>
                          <Typography color="text.secondary">{source.key}</Typography>
                        </Box>
                        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                          <Chip label={source.enabled ? "Enabled" : "Disabled"} color={source.enabled ? "success" : "default"} size="small" />
                          <Chip
                            label={source.monitoringEnabled ? "Monitoring on" : "Monitoring off"}
                            color={source.monitoringEnabled ? "primary" : "default"}
                            size="small"
                          />
                          <Chip label={(source.pathMode ?? "local").toUpperCase()} variant="outlined" size="small" />
                        </Stack>
                      </Box>

                      <Stack spacing={1}>
                        <Typography variant="body2"><strong>Input</strong>: {source.inputPath}</Typography>
                        <Typography variant="body2"><strong>Export</strong>: {source.exportPath}</Typography>
                        {source.errorPath ? <Typography variant="body2"><strong>Error</strong>: {source.errorPath}</Typography> : null}
                        {source.processedPath ? <Typography variant="body2"><strong>Processed</strong>: {source.processedPath}</Typography> : null}
                        <Typography variant="body2">
                          <strong>Tags</strong>: {source.baseTags.length > 0 ? source.baseTags.join(", ") : "No base tags"}
                        </Typography>
                      </Stack>

                      {pathEntries(pathTests[source.id]).length > 0 ? (
                        <Stack spacing={1}>
                          {pathEntries(pathTests[source.id]).map(([label, result]) => (
                            <Alert
                              key={`${source.id}-${label}`}
                              severity={result.exists && result.readable ? (result.writable || label === "Input path" ? "success" : "warning") : "error"}
                            >
                              <strong>{label}</strong>: {result.message}
                            </Alert>
                          ))}
                        </Stack>
                      ) : null}
                    </Stack>
                  </CardContent>
                  <CardActions sx={{ justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
                    <Stack direction="row" spacing={1}>
                      <Button size="small" onClick={() => openEditDialog(source)}>
                        Edit
                      </Button>
                      <Button size="small" color="error" onClick={() => removeSource(source)} disabled={busySourceId === source.id}>
                        Delete
                      </Button>
                    </Stack>
                    <Stack direction="row" spacing={1}>
                      <Button size="small" onClick={() => runPathTest(source)} disabled={busySourceId === source.id}>
                        Test paths
                      </Button>
                      <Button size="small" variant="contained" onClick={() => toggleMonitoring(source)} disabled={busySourceId === source.id}>
                        {source.monitoringEnabled ? "Disable monitoring" : "Enable monitoring"}
                      </Button>
                    </Stack>
                  </CardActions>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
      </Stack>

      <Dialog open={dialogOpen} onClose={closeDialog} fullWidth maxWidth="md">
        <DialogTitle>{formState.id ? "Edit document source" : "Create document source"}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12} md={6}>
              <TextField
                label="Label"
                fullWidth
                value={formState.label}
                onChange={(event) => setFormState((current) => ({ ...current, label: event.target.value }))}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                label="Key"
                fullWidth
                helperText="Optional. If empty, avvado derives a safe key from the label."
                value={formState.key}
                onChange={(event) => setFormState((current) => ({ ...current, key: event.target.value }))}
              />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField
                label="Path mode"
                select
                fullWidth
                value={formState.pathMode}
                onChange={(event) =>
                  setFormState((current) => ({ ...current, pathMode: event.target.value as "local" | "smb" }))
                }
                helperText="SMB credentials are reused from Settings."
              >
                <MenuItem value="local">Local</MenuItem>
                <MenuItem value="smb">SMB</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={12} md={8}>
              <TextField
                label="Input path"
                fullWidth
                helperText="Folder monitored for incoming PDFs."
                value={formState.inputPath}
                onChange={(event) => setFormState((current) => ({ ...current, inputPath: event.target.value }))}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                label="Export path"
                fullWidth
                helperText="Target folder for exported or post-processed files."
                value={formState.exportPath}
                onChange={(event) => setFormState((current) => ({ ...current, exportPath: event.target.value }))}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                label="Error path"
                fullWidth
                helperText="Optional folder for failed files."
                value={formState.errorPath}
                onChange={(event) => setFormState((current) => ({ ...current, errorPath: event.target.value }))}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                label="Processed path"
                fullWidth
                helperText="Optional folder for successfully handled files."
                value={formState.processedPath}
                onChange={(event) => setFormState((current) => ({ ...current, processedPath: event.target.value }))}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                label="Document type"
                fullWidth
                value={formState.documentType}
                onChange={(event) => setFormState((current) => ({ ...current, documentType: event.target.value }))}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                label="Cabinet"
                fullWidth
                value={formState.cabinet}
                onChange={(event) => setFormState((current) => ({ ...current, cabinet: event.target.value }))}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                label="Base tags"
                fullWidth
                helperText="Comma separated list"
                value={formState.baseTags}
                onChange={(event) => setFormState((current) => ({ ...current, baseTags: event.target.value }))}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <Stack direction="row" spacing={2} sx={{ pt: 1 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={formState.enabled}
                      onChange={(event) => setFormState((current) => ({ ...current, enabled: event.target.checked }))}
                    />
                  }
                  label="Enabled"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={formState.monitoringEnabled}
                      onChange={(event) =>
                        setFormState((current) => ({ ...current, monitoringEnabled: event.target.checked }))
                      }
                    />
                  }
                  label="Monitoring enabled"
                />
              </Stack>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog} disabled={saving}>
            Cancel
          </Button>
          <Button variant="contained" onClick={saveSource} disabled={saving}>
            {saving ? "Saving..." : "Save source"}
          </Button>
        </DialogActions>
      </Dialog>
    </AvvadoPage>
  );
}
