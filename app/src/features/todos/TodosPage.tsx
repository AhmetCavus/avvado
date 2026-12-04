import { Alert, CircularProgress } from "@mui/material";
import { AvvadoPage } from "@/design-system/components/AvvadoPage";
import { EmptyState } from "@/design-system/components/EmptyState";
import { useLoaded } from "@/lib/useLoaded";
import { fetchTodos, TodoList } from "./TodoList";

export function TodosPage() {
  const { data, error, reload } = useLoaded(fetchTodos);
  return (
    <AvvadoPage title="Tasks" subtitle="What your documents ask of you">
      {error ? <Alert severity="error">{error}</Alert> : null}
      {!data ? (
        error ? null : <CircularProgress />
      ) : data.items.length === 0 ? (
        <EmptyState title="Nothing to do" description="Tasks appear here when a document asks for something." />
      ) : (
        <TodoList todos={data.items} linked onChanged={reload} />
      )}
    </AvvadoPage>
  );
}
