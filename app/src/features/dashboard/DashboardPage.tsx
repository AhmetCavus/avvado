import { Alert, Card, CardContent, CircularProgress, Grid, Stack, Typography } from "@mui/material";
import { AvvadoCard } from "@/design-system/components/AvvadoCard";
import { AvvadoPage } from "@/design-system/components/AvvadoPage";
import { EmptyState } from "@/design-system/components/EmptyState";
import { DocumentList } from "@/features/documents/DocumentList";
import { UploadButton } from "@/features/documents/UploadButton";
import { useLoaded } from "@/lib/useLoaded";
import { fetchDashboardStats } from "./dashboardApi";

export function DashboardPage() {
  const { data, error, reload } = useLoaded(fetchDashboardStats, ({ recentDocuments }) =>
    recentDocuments.some((document) => document.status === "processing")
  );
  const cards = data && [
    { title: "Documents", value: data.documents.total, description: "In your archive" },
    { title: "Needs review", value: data.documents.needsReview, description: "Not read completely" },
    { title: "Tasks", value: data.todos.open, description: "Still open" },
    { title: "Due soon", value: data.todos.dueSoon, description: "Within 7 days or overdue" }
  ];
  return (
    <AvvadoPage title="Dashboard" subtitle="Your documents and what they ask of you">
      <Stack spacing={3} useFlexGap>
        <UploadButton onUploaded={reload} />
        {error ? <Alert severity="error">{error}</Alert> : null}
        {cards ? (
          <Grid container spacing={2}>
            {cards.map((card) => (
              <Grid item xs={6} md={3} key={card.title}>
                <AvvadoCard {...card} />
              </Grid>
            ))}
          </Grid>
        ) : error ? null : (
          <CircularProgress />
        )}
        {data && data.recentDocuments.length > 0 ? (
          <Card variant="outlined">
            <CardContent>
              <Typography variant="h6">Recent documents</Typography>
              <DocumentList documents={data.recentDocuments} />
            </CardContent>
          </Card>
        ) : data ? (
          <EmptyState title="No documents yet" description="Add a PDF and avvado tells you what it is about." />
        ) : null}
      </Stack>
    </AvvadoPage>
  );
}
