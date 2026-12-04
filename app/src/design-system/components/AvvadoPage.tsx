import { ReactNode } from "react";
import { Box, Typography, TypographyProps } from "@mui/material";

interface AvvadoPageProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function AvvadoPage({ title, subtitle, children }: AvvadoPageProps) {
  return (
    <Box>
      <Typography variant="h1">{title}</Typography>
      {subtitle && (
        <Typography variant="subtitle1" color="text.secondary" sx={{ mb: 3 }}>
          {subtitle}
        </Typography>
      )}
      <Box>{children}</Box>
    </Box>
  );
}
