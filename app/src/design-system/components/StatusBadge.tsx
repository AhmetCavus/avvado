import { Chip } from "@mui/material";

interface StatusBadgeProps {
  status: string;
  color?: "default" | "primary" | "success" | "warning" | "error" | "info";
}

export function StatusBadge({ status, color = "default" }: StatusBadgeProps) {
  return <Chip label={status} color={color} size="small" />;
}
