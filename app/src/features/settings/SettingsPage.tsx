import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  FormControlLabel,
  Radio,
  RadioGroup,
  Snackbar,
  TextField,
  Typography
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { type OcrAiSettings } from "@avvado/shared";
import { fetchSettings, resetSetup, saveSettings } from "./settingsApi";

const toText = (languages: string[]) => languages.join(", ");

const toArray = (value: string) =>
  value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

export function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetInProgress, setResetInProgress] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetConfirm, setResetConfirm] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [resetError, setResetError] = useState("");
  const [formState, setFormState] = useState<OcrAiSettings>({
    ocrBridgeUrl: "http://ocr-bridge:8090",
    ocrLanguages: ["deu", "eng", "tur"],
    aiProvider: "agent"
  });
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    fetchSettings()
      .then((settings) => {
        if (!active) {
          return;
        }
        setFormState(settings);
      })
      .catch(() => {
        setError("Unable to load settings. Using local defaults.");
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

  const maskedLanguages = useMemo(() => toText(formState.ocrLanguages), [formState.ocrLanguages]);

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      const payload: OcrAiSettings = {
        ...formState,
        ocrLanguages: toArray(maskedLanguages)
      };
      const saved = await saveSettings(payload);
      setFormState(saved);
      setNotice("Settings saved.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  };

  const openResetDialog = () => {
    setResetError("");
    setResetConfirm("");
    setResetDialogOpen(true);
  };

  const closeResetDialog = () => {
    if (resetInProgress) {
      return;
    }
    setResetDialogOpen(false);
    setResetError("");
    setResetConfirm("");
  };

  const confirmReset = async () => {
    if (resetConfirm !== "reset") {
      setResetError('Type "reset" to confirm.');
      return;
    }
    setResetInProgress(true);
    setError("");
    setResetError("");
    try {
      await resetSetup(resetConfirm);
      setResetDialogOpen(false);
      setNotice("Onboarding reset. Redirecting to setup.");
      navigate("/setup");
    } catch (submitError) {
      setResetError(submitError instanceof Error ? submitError.message : "Could not reset onboarding.");
    } finally {
      setResetInProgress(false);
    }
  };

  if (loading) {
    return <CircularProgress />;
  }

  return (
    <Box>
      <Card sx={{ p: 3 }}>
        <Box sx={{ display: "grid", gap: 2 }}>
          <Typography variant="h4">Settings</Typography>
          <TextField
            label="OCR Bridge URL"
            fullWidth
            helperText="Target URL for the OCR bridge service."
            value={formState.ocrBridgeUrl}
            onChange={(event) =>
              setFormState((current) => ({ ...current, ocrBridgeUrl: event.target.value }))
            }
          />
          <TextField
            label="OCR Languages"
            fullWidth
            helperText="Comma separated ISO language codes"
            value={maskedLanguages}
            onChange={(event) =>
              setFormState((current) => ({ ...current, ocrLanguages: toArray(event.target.value) }))
            }
          />
          <FormControl>
            <Typography component="span">AI provider</Typography>
            <RadioGroup
              row
              value={formState.aiProvider}
              onChange={(event) =>
                setFormState((current) => ({
                  ...current,
                  aiProvider: event.target.value as OcrAiSettings["aiProvider"]
                }))
              }
            >
              <FormControlLabel value="agent" control={<Radio />} label="Yappai agent" />
              <FormControlLabel value="mock" control={<Radio />} label="Off (text extraction only)" />
            </RadioGroup>
          </FormControl>
          <Typography variant="body2" color="text.secondary">
            The agent connected to avvado in Yappai Host reads new documents. Its model is set there.
          </Typography>
          <Button variant="contained" disabled={saving} onClick={submit}>
            Save settings
          </Button>
          <Button variant="outlined" color="error" onClick={openResetDialog}>
            Reset onboarding
          </Button>
        </Box>
      </Card>

      <Dialog open={resetDialogOpen} onClose={closeResetDialog} maxWidth="sm" fullWidth>
        <DialogTitle>Reset onboarding</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This will clear onboarding state and return you to the setup flow. To confirm, type <strong>reset</strong>.
          </DialogContentText>
          <TextField
            autoFocus
            fullWidth
            margin="normal"
            label='Type "reset" to confirm'
            value={resetConfirm}
            onChange={(event) => setResetConfirm(event.target.value)}
            disabled={resetInProgress}
          />
          {resetError && (
            <Alert sx={{ mt: 2 }} severity="error">
              {resetError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeResetDialog} disabled={resetInProgress}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={confirmReset}
            disabled={resetInProgress || resetConfirm !== "reset"}
          >
            {resetInProgress ? "Resetting..." : "Reset"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={2500}
        message={notice}
        onClose={() => setNotice("")}
      />
      {error && <Alert sx={{ mt: 2 }} severity="error">{error}</Alert>}
    </Box>
  );
}
