import { Alert, Box, List, ListItem, ListItemText, Typography } from "@mui/material";
import { SetupStepProps } from "../onboardingTypes";

export function WelcomeStep(_: SetupStepProps) {
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Typography variant="h5">Welcome to avvado</Typography>
      <Typography color="text.secondary">
        This setup configures the initial project state before production ingestion can start:
      </Typography>
      <Alert severity="info">
        <List>
          <ListItem>
            <ListItemText
              primary="Document sources"
              secondary="Add folders to observe for incoming PDF files."
            />
          </ListItem>
          <ListItem>
            <ListItemText
              primary="Processing pipeline"
              secondary="Enable processing steps and quality thresholds."
            />
          </ListItem>
          <ListItem>
            <ListItemText
              primary="OCR/AI"
              secondary="Set the OCR bridge and the agent that reads your documents."
            />
          </ListItem>
        </List>
      </Alert>
    </Box>
  );
}

