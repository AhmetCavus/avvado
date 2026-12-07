import { Router } from "express";
import { accountOf } from "yappio";
import type { KnownAccountListResponse } from "@avvado/shared";
import { isOperatorRole } from "../../platform/access";
import { answerAccessError, type Who } from "./account.routes";
import { grantService } from "./grant.service";

/**
 * Accounts, grants and requests, for operators. Mounted behind `requireOperator()`; it checks again itself,
 * so it stays closed even if mounted elsewhere by mistake.
 */
export function createAdminRoutes(who: Who = accountOf) {
  const router = Router();

  router.use((_request, response, next) => {
    if (!isOperatorRole(who(response).role)) {
      response.status(403).json({ message: "Only operators can manage accounts." });
      return;
    }
    next();
  });

  router.get("/accounts", async (_request, response, next) => {
    try {
      const items = await grantService.listAccounts();
      const answer: KnownAccountListResponse = { items, total: items.length };
      response.json(answer);
    } catch (error) {
      next(error);
    }
  });

  router.put("/accounts/:ownerId/grants/:capability", async (request, response, next) => {
    try {
      response.json(await grantService.grant(who(response), request.params.ownerId, request.params.capability));
    } catch (error) {
      answerAccessError(error, response, next);
    }
  });

  router.delete("/accounts/:ownerId/grants/:capability", async (request, response, next) => {
    try {
      response.json(await grantService.revoke(request.params.ownerId, request.params.capability));
    } catch (error) {
      answerAccessError(error, response, next);
    }
  });

  for (const decision of ["approve", "decline"] as const) {
    router.post(`/requests/:id/${decision}`, async (request, response, next) => {
      try {
        if (!/^[0-9a-f]{24}$/.test(request.params.id)) {
          response.status(404).json({ message: "request not found" });
          return;
        }
        response.json(await grantService.resolveRequest(who(response), request.params.id, decision));
      } catch (error) {
        answerAccessError(error, response, next);
      }
    });
  }

  return router;
}
