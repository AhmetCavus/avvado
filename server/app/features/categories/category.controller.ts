import type { Request, Response } from "express";
import { categoryService } from "./category.service";

export async function list(_request: Request, response: Response) {
  response.json(await categoryService.list());
}
