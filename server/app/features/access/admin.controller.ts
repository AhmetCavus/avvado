import type { NextFunction, Request, Response } from "express";
import { accountOf } from "yappio";
import type { KnownAccountListResponse } from "@avvado/shared";
import { isOperatorRole } from "../../platform/access";
import { HttpError } from "../../platform/http";
import type { Who } from "./account.controller";
import { grantService } from "./grant.service";

type Params = { ownerId: string; capability: string; id: string };

/** Turns operators' requests about accounts, grants and capability requests into service calls. */
export function createAdminController(who: Who = accountOf) {
  const resolve = (decision: "approve" | "decline") => async (request: Request<Pick<Params, "id">>, response: Response) => {
    if (!/^[0-9a-f]{24}$/.test(request.params.id)) {
      throw new HttpError(404, "request not found");
    }
    response.json(await grantService.resolveRequest(who(response), request.params.id, decision));
  };

  return {
    /** Checked here as well as where the routes are mounted, so they stay closed if mounted elsewhere by mistake. */
    operatorsOnly(_request: Request, response: Response, next: NextFunction) {
      if (!isOperatorRole(who(response).role)) {
        throw new HttpError(403, "Only operators can manage accounts.");
      }
      next();
    },

    async accounts(_request: Request, response: Response) {
      const items = await grantService.listAccounts();
      const answer: KnownAccountListResponse = { items, total: items.length };
      response.json(answer);
    },

    async grant(request: Request<Pick<Params, "ownerId" | "capability">>, response: Response) {
      response.json(await grantService.grant(who(response), request.params.ownerId, request.params.capability));
    },

    async revoke(request: Request<Pick<Params, "ownerId" | "capability">>, response: Response) {
      response.json(await grantService.revoke(request.params.ownerId, request.params.capability));
    },

    approve: resolve("approve"),
    decline: resolve("decline")
  };
}
