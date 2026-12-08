import { Router } from "express";
import { knownId } from "../../platform/access";
import * as controller from "./todo.controller";

export function createTodoRoutes() {
  const router = Router();
  router.param("id", knownId);

  router.get("/", controller.list);
  router.patch("/:id", controller.setStatus);

  return router;
}
