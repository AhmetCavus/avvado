import type { Request, Response } from "express";
import { accountOf } from "yappio";
import { isOperatorRole } from "../../platform/access";
import { accountService } from "./account.service";
import { grantService, type SignedIn } from "./grant.service";

/** Who sends a request. yappio's `accountOf` in the server; tests read it from a header. */
export type Who = (response: Response) => SignedIn;

/** Turns requests about the signed-in person's own account into service calls. */
export function createAccountController(who: Who = accountOf) {
  return {
    async info(_request: Request, response: Response) {
      response.json(await accountService.info(who(response)));
    },

    async requests(_request: Request, response: Response) {
      response.json(await grantService.requestsOf(who(response).sub));
    },

    async request(request: Request, response: Response) {
      const account = who(response);
      const body = (request.body ?? {}) as { capability?: unknown; note?: unknown };
      const actor = { ownerId: account.sub, isOperator: isOperatorRole(account.role) };
      response.status(201).json(await grantService.requestCapability(actor, body.capability, body.note));
    }
  };
}
