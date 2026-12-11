import { Chip } from "@mui/material";

export function ProcessingStatusBadge({ status }: { status: string }) {
  return <Chip size="small" color={status === "failed" ? "error" : status === "completed" ? "success" : "warning"} label={status} />;
}
