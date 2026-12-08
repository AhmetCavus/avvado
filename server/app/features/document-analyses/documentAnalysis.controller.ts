import type { Request, Response } from "express";
import { ownerOf } from "../../platform/access";
import { found } from "../../platform/http";
import { documentAnalysisService } from "./documentAnalysis.service";

export async function detail(request: Request<{ id: string }>, response: Response) {
  const analysis = await documentAnalysisService.getById(ownerOf(response), request.params.id);
  response.json(found(analysis, "document analysis"));
}
