import { ReactNode } from "react";
import { Card, CardContent, Typography } from "@mui/material";

interface AvvadoCardProps {
  title: string;
  value: ReactNode;
  description?: string;
}

export function AvvadoCard({ title, value, description }: AvvadoCardProps) {
  return (
    <Card variant="outlined" sx={{ height: "100%" }}>
      <CardContent>
        <Typography color="text.secondary" gutterBottom>
          {title}
        </Typography>
        <Typography variant="h5" sx={{ mb: 1 }}>
          {value}
        </Typography>
        {description ? <Typography color="text.secondary">{description}</Typography> : null}
      </CardContent>
    </Card>
  );
}
