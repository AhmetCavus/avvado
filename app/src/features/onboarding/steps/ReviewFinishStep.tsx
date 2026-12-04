import { Box, Checkbox, FormControlLabel, List, ListItem, ListItemText, Typography } from "@mui/material";
import { SetupStepProps } from "../onboardingTypes";

export function ReviewFinishStep({ draft, onDraftChange }: SetupStepProps) {
  const smbSources = draft.sources.filter((source) => source.pathMode === "smb").length;
  const enabledPipelineSteps = Object.values(draft.pipeline.steps).filter(Boolean).length;

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Typography variant="h6">Review setup</Typography>
      <List>
        <ListItem>
          <ListItemText primary="Document sources" secondary={`${draft.sources.length} source(s) configured, ${smbSources} SMB`} />
        </ListItem>
        <ListItem>
          <ListItemText
            primary="Pipeline enabled steps"
            secondary={`${enabledPipelineSteps} / ${Object.keys(draft.pipeline.steps).length}`}
          />
        </ListItem>
        <ListItem>
          <ListItemText primary="OCR bridge" secondary={draft.ocrAi.ocrBridgeUrl} />
        </ListItem>
        <ListItem>
          <ListItemText primary="AI provider" secondary={draft.ocrAi.aiProvider === "agent" ? "Yappai agent" : "Off"} />
        </ListItem>
        <ListItem>
          <ListItemText
            primary="Enable ingestion after setup"
            secondary={draft.enableIngestionAfterSetup ? "Yes" : "No"}
          />
        </ListItem>
      </List>
      <FormControlLabel
        control={
          <Checkbox
            checked={draft.enableIngestionAfterSetup}
            onChange={(event) =>
              onDraftChange({ ...draft, enableIngestionAfterSetup: event.target.checked })
            }
          />
        }
        label="Enable ingestion after setup"
      />
    </Box>
  );
}
