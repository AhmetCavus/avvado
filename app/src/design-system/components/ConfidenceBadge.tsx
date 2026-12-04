import { LinearProgress, Stack, Typography } from "@mui/material";

export function ConfidenceBadge({ confidence }: { confidence?: number }) {
  const safe = typeof confidence === "number" ? Math.max(0, Math.min(1, confidence)) : 0;
  return (
    <Stack spacing={0.5} sx={{ width: 140 }}>
      <Typography variant="caption">Confidence {Math.round(safe * 100)}%</Typography>
      <LinearProgress variant="determinate" value={safe * 100} />
    </Stack>
  );
}
