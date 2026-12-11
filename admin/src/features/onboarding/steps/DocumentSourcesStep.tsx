import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  Radio,
  RadioGroup,
  TextField,
  Typography
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import { SetupStepProps } from "../onboardingTypes";
import { createSourceDraft } from "../services/sourceDraft.service";
import type { TestPathEntry } from "@avvado/shared";

const isSmbLikePath = (value: string) => /^(\/\/|\\\\|smb:\/\/)/i.test(value.trim());

const statusColor = (entry?: TestPathEntry) => {
  if (!entry || entry.result === "not_tested") {
    return "default";
  }
  if (entry.result === "success") {
    return "success";
  }
  if (entry.result === "warning" || entry.result === "not_implemented") {
    return "warning";
  }
  return "error";
};

const hasGlobalSmbCredentials = (draft: SetupStepProps["draft"]) =>
  Boolean(draft.ocrAi.smbHost?.trim() && draft.ocrAi.smbUsername?.trim() && draft.ocrAi.smbPassword?.trim());

const resolveStatus = (sourceKey: string, sourceIndex: number, testStatuses?: TestPathEntry[]) => {
  const entriesByIndex = testStatuses?.filter((entry) => entry.sourceIndex === sourceIndex) ?? [];
  if (entriesByIndex.length > 0) {
    const failed = entriesByIndex.find((entry) => entry.result === "failed");
    if (failed) {
      return failed;
    }
    const warning = entriesByIndex.find((entry) => entry.result === "warning");
    if (warning) {
      return warning;
    }
    return entriesByIndex.find((entry) => entry.result === "success");
  }

  const entries = testStatuses?.filter((entry) => entry.sourceKey === sourceKey) ?? [];
  const failed = entries.find((entry) => entry.result === "failed");
  if (failed) {
    return failed;
  }
  const warning = entries.find((entry) => entry.result === "warning");
  if (warning) {
    return warning;
  }
  const notImplemented = entries.find((entry) => entry.result === "not_implemented");
  if (notImplemented) {
    return notImplemented;
  }
  return entries.find((entry) => entry.result === "success");
};

const smbPathHint =
  "Use UNC/smb path format like //server/share/folder or smb://server/share/folder.";

export function DocumentSourcesStep({ draft, onDraftChange, testStatuses, onTestPaths }: SetupStepProps) {
  const updateSource = (index: number, updates: Partial<(typeof draft.sources)[number]>) => {
    const sources = [...draft.sources];
    sources[index] = { ...sources[index], ...updates };
    if (updates.inputPath !== undefined && isSmbLikePath(updates.inputPath)) {
      sources[index].pathMode = "smb";
    }
    if (updates.exportPath !== undefined && isSmbLikePath(updates.exportPath)) {
      sources[index].pathMode = "smb";
    }
    onDraftChange({ ...draft, sources });
  };

  const removeSource = (index: number) => {
    const sources = [...draft.sources];
    sources.splice(index, 1);
    onDraftChange({ ...draft, sources });
  };

  const addSource = () => {
    onDraftChange({
      ...draft,
      sources: [...draft.sources, createSourceDraft()]
    });
  };

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Typography variant="h6">Document sources</Typography>
      <Typography color="text.secondary">Add one or more folders avvado will watch for incoming documents.</Typography>
      <Alert severity="info" variant="outlined">
        Folder watching works with local folders and SMB sources. Local paths use direct filesystem watching, while SMB paths use
        periodic remote polling through the configured SMB client.
      </Alert>

      {draft.sources.some((source) => source.pathMode === "smb") && (
        <Card variant="outlined">
          <CardContent sx={{ display: "grid", gap: 2 }}>
            <Typography variant="subtitle2">Shared SMB access profile</Typography>
            <Typography variant="body2" color="text.secondary">
              Configure once and reuse for all SMB sources.
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} md={4}>
                <TextField
                  fullWidth
                  label="SMB host"
                  helperText="Optional if every SMB path already starts with //host/."
                  value={draft.ocrAi.smbHost || ""}
                  onChange={(event) =>
                    onDraftChange({
                      ...draft,
                      ocrAi: { ...draft.ocrAi, smbHost: event.target.value }
                    })
                  }
                />
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField
                  fullWidth
                  label="SMB username"
                  helperText="Used for SMB source validation."
                  value={draft.ocrAi.smbUsername || ""}
                  onChange={(event) =>
                    onDraftChange({
                      ...draft,
                      ocrAi: { ...draft.ocrAi, smbUsername: event.target.value }
                    })
                  }
                />
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField
                  fullWidth
                  type="password"
                  label="SMB password"
                  helperText="Used for SMB source validation."
                  value={draft.ocrAi.smbPassword || ""}
                  onChange={(event) =>
                    onDraftChange({
                      ...draft,
                      ocrAi: { ...draft.ocrAi, smbPassword: event.target.value }
                    })
                  }
                />
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      )}

      {draft.sources.map((source, index) => {
        const status = resolveStatus(source.key || `source-${index}`, index, testStatuses);
        const sourceStatus =
          source.pathMode === "smb"
            ? hasGlobalSmbCredentials(draft)
            ? "SMB mode with credentials configured."
            : "SMB mode: credentials required for path checks."
            : "Using local filesystem paths.";

        return (
          <Card key={`source-${index}`} variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" gutterBottom>
                {source.label || source.key || `Source ${index + 1}`}
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Input path"
                    helperText={
                      source.pathMode === "smb"
                        ? `${smbPathHint} Use this for NAS share validation.`
                        : "Local folder where new PDFs arrive."
                    }
                    value={source.inputPath}
                    onChange={(event) => updateSource(index, { inputPath: event.target.value })}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Export path"
                    helperText={
                      source.pathMode === "smb"
                        ? `${smbPathHint} Use this for NAS share validation.`
                        : "Local folder where processed files are moved."
                    }
                    value={source.exportPath}
                    onChange={(event) => updateSource(index, { exportPath: event.target.value })}
                  />
                </Grid>

                <Grid item xs={12}>
                  <FormControl>
                    <RadioGroup
                      row
                      value={source.pathMode ?? "local"}
                      onChange={(event) =>
                        updateSource(index, {
                          pathMode: event.target.value as "local" | "smb"
                        })
                      }
                    >
                      <FormControlLabel value="local" control={<Radio />} label="Local folder (recommended for ingestion)" />
                      <FormControlLabel
                        value="smb"
                        control={<Radio />}
                        label="SMB path"
                      />
                    </RadioGroup>
                  </FormControl>
                </Grid>

                {source.pathMode === "smb" && (
                    <Grid item xs={12}>
                      <Alert severity="info">
                        This source uses the shared SMB access profile defined above.
                      </Alert>
                    </Grid>
                )}

                <Grid item xs={12}>
                  <Chip color={statusColor(status)} label={status ? `${status.result}: ${status.message}` : sourceStatus} />
                  <Button
                    onClick={() => onTestPaths?.(index)}
                    sx={{ ml: 1 }}
                    size="small"
                    variant="outlined"
                  >
                    Test paths
                  </Button>
                  <Button
                    onClick={() => removeSource(index)}
                    color="error"
                    sx={{ ml: 1 }}
                    size="small"
                    variant="text"
                    startIcon={<DeleteIcon />}
                  >
                    Remove source
                  </Button>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        );
      })}

      <Divider />
      <Button variant="outlined" onClick={addSource}>
        Add source
      </Button>
    </Box>
  );
}
