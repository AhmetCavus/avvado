import { Router, type NextFunction, type Response } from "express";
import { accountOf } from "yappio";
import type { AccountInfo } from "@avvado/shared";
import { isOperatorRole } from "../../platform/access";
import { aiUsageService } from "../ai-usage/aiUsage.service";
import { AccessError, grantService, type SignedIn } from "./grant.service";

export type Who = (response: Response) => SignedIn;

export const answerAccessError = (error: unknown, response: Response, next: NextFunction) => {
  if (error instanceof AccessError) {
    response.status(error.status).json({ message: error.message });
    return;
  }
  next(error);
};

/** The signed-in person's own account: who they are, what they may use, and their requests. */
export function createAccountRoutes(who: Who = accountOf) {
  const router = Router();

  router.get("/", async (_request, response, next) => {
    try {
      const account = who(response);
      const actor = { ownerId: account.sub, isOperator: isOperatorRole(account.role) };
      await grantService.recordSignIn(account);
      const [capabilities, aiUsage] = await Promise.all([grantService.capabilitiesOf(actor), aiUsageService.usage(actor)]);
      const info: AccountInfo = {
        id: account.sub,
        name: account.name ?? "",
        email: account.email ?? "",
        role: account.role ?? "",
        isOperator: actor.isOperator,
        capabilities,
        aiUsage
      };
      response.json(info);
    } catch (error) {
      next(error);
    }
  });

  router.get("/requests", async (_request, response, next) => {
    try {
      response.json(await grantService.requestsOf(who(response).sub));
    } catch (error) {
      next(error);
    }
  });

  router.post("/requests", async (request, response, next) => {
    try {
      const account = who(response);
      const body = (request.body ?? {}) as { capability?: unknown; note?: unknown };
      const created = await grantService.requestCapability(
        { ownerId: account.sub, isOperator: isOperatorRole(account.role) },
        body.capability,
        body.note
      );
      response.status(201).json(created);
    } catch (error) {
      answerAccessError(error, response, next);
    }
  });

  return router;
}
