import { Router } from "express";
import { categoryService } from "./category.service";

export function createCategoryRoutes() {
  const router = Router();

  router.get("/", async (_, response) => {
    response.json(await categoryService.list());
  });

  return router;
};
