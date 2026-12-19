import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  List,
  ListItem,
  ListItemText
} from "@mui/material";

export type ConfirmDialogProps = {
  open: boolean;
  title: string;
  body: ReactNode;
  /** What happens when confirmed, one item per line. */
  consequences?: string[];
  confirmLabel: string;
  /** Runs on confirm; the dialog stays open and shows the error if it throws. */
  onConfirm: () => Promise<void>;
  onClose: () => void;
};

/**
 * Asks before something is removed. Cancel has the focus, so Enter never confirms; the confirm button is red and
 * shows progress while the request runs.
 */
export function ConfirmDialog({ open, title, body, consequences = [], confirmLabel, onConfirm, onClose }: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cancel = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      setBusy(false);
      setError("");
    }
  }, [open]);

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      await onConfirm();
      onClose();
    } catch (confirmError) {
      setError(confirmError instanceof Error ? confirmError.message : "That did not work.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      aria-labelledby="confirm-dialog-title"
      maxWidth="xs"
      fullWidth
      // The dialog would focus its own frame; Cancel gets the focus instead, so Enter never confirms.
      TransitionProps={{ onEntered: () => cancel.current?.focus() }}
    >
      <DialogTitle id="confirm-dialog-title">{title}</DialogTitle>
      <DialogContent>
        <DialogContentText component="div">{body}</DialogContentText>
        {consequences.length > 0 ? (
          <List dense disablePadding sx={{ listStyle: "disc", pl: 3 }}>
            {consequences.map((line) => (
              <ListItem key={line} disableGutters sx={{ display: "list-item", py: 0 }}>
                <ListItemText primary={line} />
              </ListItem>
            ))}
          </List>
        ) : null}
        {error ? (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button ref={cancel} onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button
          onClick={confirm}
          disabled={busy}
          color="error"
          variant="contained"
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
