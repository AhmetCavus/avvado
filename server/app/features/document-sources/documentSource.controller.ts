import type { Request, Response } from "express";
import { actorOf, ownerOf } from "../../platform/access";
import { asBadRequest, found } from "../../platform/http";
import { documentSourceService } from "./documentSource.service";

const SOURCE = "document source";

export async function list(_request: Request, response: Response) {
  response.json(await documentSourceService.list(ownerOf(response)));
}

export async function detail(request: Request<{ id: string }>, response: Response) {
  response.json(found(await documentSourceService.getById(ownerOf(response), request.params.id), SOURCE));
}

export async function create(request: Request, response: Response) {
  const created = await asBadRequest(
    () => documentSourceService.create(ownerOf(response), request.body),
    "Unable to create document source."
  );
  response.status(201).json(created);
}

export async function update(request: Request<{ id: string }>, response: Response) {
  const updated = await asBadRequest(
    () => documentSourceService.update(ownerOf(response), request.params.id, request.body),
    "Unable to update document source."
  );
  response.json(found(updated, SOURCE));
}

export async function remove(request: Request<{ id: string }>, response: Response) {
  response.json(found(await documentSourceService.remove(ownerOf(response), request.params.id), SOURCE));
}

export async function testPaths(request: Request<{ id: string }>, response: Response) {
  response.json(found(await documentSourceService.testPaths(actorOf(response), request.params.id), SOURCE));
}

const monitoring = (enabled: boolean) => async (request: Request<{ id: string }>, response: Response) => {
  response.json(found(await documentSourceService.setMonitoring(ownerOf(response), request.params.id, enabled), SOURCE));
};

export const enableMonitoring = monitoring(true);
export const disableMonitoring = monitoring(false);
