import type { Request, Response } from "express";
import type { TodoStatus } from "@avvado/shared";
import { ownerOf } from "../../platform/access";
import { found, HttpError } from "../../platform/http";
import { todoService } from "./todo.service";

const STATUSES: readonly TodoStatus[] = ["open", "in_progress", "done", "ignored"];

export async function list(_request: Request, response: Response) {
  response.json(await todoService.list(ownerOf(response)));
}

export async function setStatus(request: Request<{ id: string }>, response: Response) {
  const status = STATUSES.find((entry) => entry === request.body?.status);
  if (!status) {
    throw new HttpError(400, "unknown status");
  }
  response.json(found(await todoService.setStatus(ownerOf(response), request.params.id, status), "todo"));
}
