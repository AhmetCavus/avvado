import { Router } from "express";
import type { TodoStatus } from "@avvado/shared";
import { knownId, ownerOf } from "../../platform/access";
import { todoService } from "./todo.service";

const STATUSES: readonly TodoStatus[] = ["open", "in_progress", "done", "ignored"];

export function createTodoRoutes() {
  const router = Router();
  router.param("id", knownId);

  router.get("/", async (_, response) => {
    response.json(await todoService.list(ownerOf(response)));
  });

  router.patch("/:id", async (request, response) => {
    const status = STATUSES.find((entry) => entry === request.body?.status);
    if (!status) {
      response.status(400).json({ message: "unknown status" });
      return;
    }
    const updated = await todoService.setStatus(ownerOf(response), request.params.id, status);
    if (!updated) {
      response.status(404).json({ message: "todo not found" });
      return;
    }
    response.json(updated);
  });

  return router;
}
