import { Router } from "express";
import * as controller from "./category.controller";

export function createCategoryRoutes() {
  const router = Router();
  router.get("/", controller.list);
  return router;
}
