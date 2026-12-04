import { Typography } from "@mui/material";

export function SectionHeader({ title }: { title: string }) {
  return <Typography variant="h6" sx={{ mt: 2, mb: 1 }}>{title}</Typography>;
}
