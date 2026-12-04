import { Card, CardContent, Chip, Typography } from "@mui/material";
import type { AvvadoDocument } from "@avvado/shared";

export function DocumentCard({ document }: { document: AvvadoDocument }) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="h6">{document.title}</Typography>
        <Typography color="text.secondary">{document.documentType ?? "Unclassified"}</Typography>
        <Typography variant="body2" sx={{ mt: 1 }}>
          {document.tags.join(", ")}
        </Typography>
        <Chip size="small" label={document.status} sx={{ mt: 1 }} />
      </CardContent>
    </Card>
  );
}
