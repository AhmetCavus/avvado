import { ReactNode } from "react";
import { Card, CardContent, Typography } from "@mui/material";
import type { DocumentTodo, TodoPriority } from "@avvado/shared";

export function TodoCard({
  todo,
  header
}: {
  todo: Pick<DocumentTodo, "title" | "description" | "priority" | "dueDate" | "status">;
  header?: ReactNode;
}) {
  return (
    <Card variant="outlined">
      <CardContent>
        {header ? <Typography variant="body2">{header}</Typography> : null}
        <Typography variant="h6">{todo.title}</Typography>
        <Typography color="text.secondary">{todo.description}</Typography>
        <Typography color="text.secondary">
          {todo.priority as TodoPriority} • {todo.status} {todo.dueDate ? `• due ${new Date(todo.dueDate).toLocaleDateString()}` : ""}
        </Typography>
      </CardContent>
    </Card>
  );
}
