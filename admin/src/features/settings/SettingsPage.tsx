import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  Checkbox,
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
import type { OcrAiSettings, OcrAiSettingsInput } from "@avvado/shared";
import { DEFAULT_LIMITS } from "@/lib/accessConstants";
import { fetchSettings, resetSetup, saveSettings } from "./settingsApi";

const toText = (languages: string[]) => languages.join(", ");

/** One host per line. */
const toHosts = (value: string) =>
  value
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .filter(Boolean);

const toLimit = (value: string) => (value.trim() === "" ? Number.NaN : Number(value));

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
    aiProvider: "agent",
    hasSmbPassword: false,
    smbAllowedHosts: [],
    aiDailyLimit: DEFAULT_LIMITS.daily,
    aiRaisedDailyLimit: DEFAULT_LIMITS.raised
  });
  const [hostsText, setHostsText] = useState("");
  const [limits, setLimits] = useState({ daily: String(DEFAULT_LIMITS.daily), raised: String(DEFAULT_LIMITS.raised) });
  /** Empty keeps the stored password; only a typed value or "remove" changes it. */
  const [newPassword, setNewPassword] = useState("");
  const [removePassword, setRemovePassword] = useState(false);

  const showSaved = (settings: OcrAiSettings) => {
    setFormState(settings);
    setHostsText(settings.smbAllowedHosts.join("\n"));
    setLimits({ daily: String(settings.aiDailyLimit), raised: String(settings.aiRaisedDailyLimit) });
    setNewPassword("");
    setRemovePassword(false);
  };
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    fetchSettings()
      .then((settings) => {
        if (!active) {
          return;
        }
        showSaved(settings);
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
      const { hasSmbPassword: _shown, ...editable } = formState;
      const payload: OcrAiSettingsInput = {
        ...editable,
        ocrLanguages: toArray(maskedLanguages),
        smbAllowedHosts: toHosts(hostsText),
        aiDailyLimit: toLimit(limits.daily),
        aiRaisedDailyLimit: toLimit(limits.raised),
        ...(removePassword ? { smbPassword: "" } : newPassword ? { smbPassword: newPassword } : {})
      };
      showSaved(await saveSettings(payload));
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

          <Typography variant="h6">AI limits</Typography>
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { sm: "1fr 1fr" } }}>
            <TextField
              label="AI analyses per day"
              type="number"
              inputProps={{ min: 0, step: 1 }}
              helperText="For every account. Operators are not limited."
              value={limits.daily}
              onChange={(event) => setLimits((current) => ({ ...current, daily: event.target.value }))}
            />
            <TextField
              label="AI analyses per day, raised"
              type="number"
              inputProps={{ min: 0, step: 1 }}
              helperText='For accounts holding "More AI analyses".'
              value={limits.raised}
              onChange={(event) => setLimits((current) => ({ ...current, raised: event.target.value }))}
            />
          </Box>

          <Typography variant="h6">Shared SMB access</Typography>
          <Typography variant="body2" color="text.secondary">
            Used for operators&apos; SMB sources without their own credentials. Other accounts never use it.
          </Typography>
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { sm: "1fr 1fr" } }}>
            <TextField
              label="SMB host"
              value={formState.smbHost ?? ""}
              onChange={(event) => setFormState((current) => ({ ...current, smbHost: event.target.value }))}
            />
            <TextField
              label="SMB username"
              autoComplete="off"
              value={formState.smbUsername ?? ""}
              onChange={(event) => setFormState((current) => ({ ...current, smbUsername: event.target.value }))}
            />
          </Box>
          <TextField
            label="SMB password"
            type="password"
            autoComplete="new-password"
            disabled={removePassword}
            placeholder={formState.hasSmbPassword ? "•••••••• (set)" : ""}
            helperText={
              removePassword
                ? "The stored password will be removed when you save."
                : formState.hasSmbPassword
                  ? "A password is set. Leave this empty to keep it."
                  : "No password is set."
            }
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          {formState.hasSmbPassword ? (
            <FormControlLabel
              control={<Checkbox checked={removePassword} onChange={(event) => setRemovePassword(event.target.checked)} />}
              label="Remove the stored password"
            />
          ) : null}

          <TextField
            label="Allowed SMB hosts"
            multiline
            minRows={3}
            fullWidth
            helperText="One host name or IP address per line. Accounts that are not operators can reach only these hosts. Empty: none."
            value={hostsText}
            onChange={(event) => setHostsText(event.target.value)}
          />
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
