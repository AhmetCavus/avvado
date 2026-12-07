import type { RequestHandler, Response } from "express";
import { accountOf } from "yappio";
import type { GrantableCapability } from "@avvado/shared";
import { backgroundActor, isOperatorRole } from "../../platform/access";
import { grantService } from "./grant.service";

/**
 * Lets a request through only for operators and accounts holding the capability right now. Looked up on every
 * request, without a cache, so a revoke applies at once.
 */
export const requireCapability =
  (capability: GrantableCapability, who: (response: Response) => { sub: string; role?: string } = accountOf): RequestHandler =>
  async (_request, response, next) => {
    try {
      const { sub, role } = who(response);
      if (await grantService.holds({ ownerId: sub, isOperator: isOperatorRole(role) }, capability)) {
        next();
        return;
      }
      response.status(403).json({ message: `This needs the capability "${capability}". You can request it from an operator.` });
    } catch (error) {
      next(error);
    }
  };

/** For work without a request: whether the account holds the capability, by its role at the last sign-in. */
export async function holdsCapability(ownerId: string, capability: GrantableCapability): Promise<boolean> {
  return grantService.holds(await backgroundActor(ownerId), capability);
}
