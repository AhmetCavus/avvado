import { Box, FormControl, FormControlLabel, Radio, RadioGroup, TextField, Typography } from "@mui/material";
import type { AiProvider } from "@avvado/shared";
import { SetupStepProps } from "../onboardingTypes";

export function OcrAiSettingsStep({ draft, onDraftChange }: SetupStepProps) {
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Typography variant="h6">OCR / AI settings</Typography>
      <TextField
        label="OCR Bridge URL"
        fullWidth
        helperText="Address of the OCR bridge service used for PDF text extraction."
        value={draft.ocrAi.ocrBridgeUrl}
        onChange={(event) =>
          onDraftChange({ ...draft, ocrAi: { ...draft.ocrAi, ocrBridgeUrl: event.target.value } })
        }
      />
      <TextField
        label="OCR languages"
        fullWidth
        helperText="Comma-separated ISO language codes, for example: deu, eng, tur."
        value={draft.ocrAi.ocrLanguages}
        onChange={(event) =>
          onDraftChange({
            ...draft,
            ocrAi: { ...draft.ocrAi, ocrLanguages: event.target.value }
          })
        }
      />
      <FormControl>
        <Typography component="span">AI provider</Typography>
        <RadioGroup
          row
          value={draft.ocrAi.aiProvider}
          onChange={(event) =>
            onDraftChange({
              ...draft,
              ocrAi: { ...draft.ocrAi, aiProvider: event.target.value as AiProvider }
            })
          }
        >
          <FormControlLabel value="agent" control={<Radio />} label="Yappai agent" />
          <FormControlLabel value="mock" control={<Radio />} label="Off (text extraction only)" />
        </RadioGroup>
      </FormControl>
      <Typography variant="body2" color="text.secondary">
        Connect an agent named “reader” to avvado in Yappai Host. Its model is set there.
      </Typography>
    </Box>
  );
}
