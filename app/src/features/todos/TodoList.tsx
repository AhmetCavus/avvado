import { useState } from "react";
import { Alert, Checkbox, List, ListItem, ListItemIcon, ListItemText } from "@mui/material";
import { Link } from "react-router-dom";
import type { DocumentTodo, TodoListResponse } from "@avvado/shared";
import { clientRoutes, requestJson } from "@/integration/yappioClient";

export const fetchTodos = () => requestJson<TodoListResponse>(clientRoutes.todos);

const setStatus = (id: string, status: DocumentTodo["status"]) =>
  requestJson<DocumentTodo>(`${clientRoutes.todos}/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });

export function TodoList({
  todos,
  linked = false,
  onChanged
}: {
  todos: DocumentTodo[];
  /** Link each to-do to its document. */
  linked?: boolean;
  onChanged: () => void;
}) {
  const [error, setError] = useState("");
  return (
    <>
      {error ? <Alert severity="error">{error}</Alert> : null}
      <List disablePadding>
        {todos.map((todo) => {
          const done = todo.status === "done";
          const due = todo.dueDate ? `Due ${new Date(`${todo.dueDate}T00:00`).toLocaleDateString()}` : "";
          return (
            <ListItem key={todo.id} divider disableGutters alignItems="flex-start">
              <ListItemIcon sx={{ minWidth: 44 }}>
                <Checkbox
                  edge="start"
                  checked={done}
                  inputProps={{ "aria-label": todo.title }}
                  onChange={() => {
                    setError("");
                    setStatus(todo.id, done ? "open" : "done")
                      .then(onChanged)
                      .catch((failure: Error) => setError(failure.message));
                  }}
                />
              </ListItemIcon>
              <ListItemText
                sx={{ textDecoration: done ? "line-through" : undefined }}
                primary={
                  linked ? (
                    <Link className="link" to={`/documents/${todo.documentId}`}>
                      {todo.title}
                    </Link>
                  ) : (
                    todo.title
                  )
                }
                secondary={[due, todo.description].filter(Boolean).join(" • ")}
              />
            </ListItem>
          );
        })}
      </List>
    </>
  );
}
