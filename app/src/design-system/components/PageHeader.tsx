import { Typography } from "@mui/material";

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <>
      <Typography variant="h4">{title}</Typography>
      {subtitle ? <Typography color="text.secondary">{subtitle}</Typography> : null}
    </>
  );
}
