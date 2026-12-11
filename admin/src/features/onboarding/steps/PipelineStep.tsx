import { Box, Button, FormControlLabel, Switch, TextField, Typography } from "@mui/material";
import { SetupStepProps } from "../onboardingTypes";

export function PipelineStep({ draft, onDraftChange }: SetupStepProps) {
  const updateStep = (key: keyof typeof draft.pipeline.steps, value: boolean) => {
    onDraftChange({
      ...draft,
      pipeline: {
        ...draft.pipeline,
        steps: { ...draft.pipeline.steps, [key]: value }
      }
    });
  };

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Typography variant="h6">Processing pipeline</Typography>
      <FormControlLabel
        control={
          <Switch
            checked={draft.pipeline.steps.waitForStableFile}
            onChange={(_, checked) => updateStep("waitForStableFile", checked)}
          />
        }
        label="waitForStableFile"
      />
      <FormControlLabel
        control={
          <Switch
            checked={draft.pipeline.steps.ocrScan}
            onChange={(_, checked) => updateStep("ocrScan", checked)}
          />
        }
        label="ocrScan"
      />
      <FormControlLabel
        control={
          <Switch
            checked={draft.pipeline.steps.aiAnalysis}
            onChange={(_, checked) => updateStep("aiAnalysis", checked)}
          />
        }
        label="aiAnalysis"
      />
      <FormControlLabel
        control={
          <Switch
            checked={draft.pipeline.steps.generateFilename}
            onChange={(_, checked) => updateStep("generateFilename", checked)}
          />
        }
        label="generateFilename"
      />
      <FormControlLabel
        control={
          <Switch
            checked={draft.pipeline.steps.createTodos}
            onChange={(_, checked) => updateStep("createTodos", checked)}
          />
        }
        label="createTodos"
      />
      <FormControlLabel
        control={
          <Switch
            checked={draft.pipeline.steps.saveOcrContent}
            onChange={(_, checked) => updateStep("saveOcrContent", checked)}
          />
        }
        label="saveOcrContent"
      />
      <FormControlLabel
        control={
          <Switch
            checked={draft.pipeline.steps.exportFile}
            onChange={(_, checked) => updateStep("exportFile", checked)}
          />
        }
        label="exportFile"
      />
      <TextField
        label="Confidence threshold"
        type="number"
        inputProps={{ min: 0, max: 1, step: 0.05 }}
        value={draft.pipeline.settings.confidenceThreshold}
        onChange={(event) =>
          onDraftChange({
            ...draft,
            pipeline: {
              ...draft.pipeline,
              settings: {
                ...draft.pipeline.settings,
                confidenceThreshold: Number(event.target.value)
              }
            }
          })
        }
      />
      <FormControlLabel
        control={
          <Switch
            checked={draft.pipeline.settings.saveFullOcrText}
            onChange={(_, checked) =>
              onDraftChange({
                ...draft,
                pipeline: {
                  ...draft.pipeline,
                  settings: { ...draft.pipeline.settings, saveFullOcrText: checked }
                }
              })
            }
          />
        }
        label="saveFullOcrText"
      />
      <FormControlLabel
        control={
          <Switch
            checked={draft.pipeline.settings.overwriteExistingFiles}
            onChange={(_, checked) =>
              onDraftChange({
                ...draft,
                pipeline: {
                  ...draft.pipeline,
                  settings: {
                    ...draft.pipeline.settings,
                    overwriteExistingFiles: checked
                  }
                }
              })
            }
          />
        }
        label="overwriteExistingFiles"
      />
      <Button
        variant="text"
        onClick={() =>
          onDraftChange({
            ...draft,
            pipeline: {
              ...draft.pipeline,
              enabled: !draft.pipeline.enabled,
              label: draft.pipeline.label
            }
          })
        }
      >
        Toggle pipeline active: {draft.pipeline.enabled ? "enabled" : "disabled"}
      </Button>
    </Box>
  );
}
