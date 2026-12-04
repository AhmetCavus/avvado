import { useRef, useState } from "react";
import { Alert, Button, Stack, Typography } from "@mui/material";
import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import { uploadDocument } from "./documentsApi";

/** The API's limit for one file. */
const MAX_BYTES = 10 * 1024 * 1024;

export function UploadButton({ onUploaded }: { onUploaded: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const upload = async (files: File[]) => {
    setBusy(true);
    const failed: string[] = [];
    for (const file of files) {
      try {
        if (file.size > MAX_BYTES) {
          throw new Error("This file is too large.");
        }
        await uploadDocument(file);
      } catch (error) {
        failed.push(`${file.name}: ${error instanceof Error ? error.message : "The upload did not work."}`);
      }
    }
    setErrors(failed);
    setBusy(false);
    onUploaded();
  };

  return (
    <Stack spacing={1.5} alignItems="flex-start">
      <Stack direction="row" spacing={2} alignItems="center" useFlexGap flexWrap="wrap">
        <Button
          variant="contained"
          startIcon={<UploadFileOutlined />}
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {busy ? "Uploading…" : "Add PDFs"}
        </Button>
        <Typography variant="body2" color="text.secondary">
          Up to 10 MB each. Other users cannot see them.
        </Typography>
      </Stack>
      <input
        ref={input}
        type="file"
        accept="application/pdf"
        multiple
        hidden
        aria-label="Add PDFs"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length > 0) {
            void upload(files);
          }
        }}
      />
      {errors.map((error) => (
        <Alert key={error} severity="error">
          {error}
        </Alert>
      ))}
    </Stack>
  );
}
