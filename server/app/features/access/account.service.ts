import type { AccountInfo } from "@avvado/shared";
import { isOperatorRole } from "../../platform/access";
import { aiUsageService } from "../ai-usage/aiUsage.service";
import { grantService, type SignedIn } from "./grant.service";

export const accountService = {
  /** Who the person is, what they may use and today's AI usage. Records the sign-in on the way. */
  async info(account: SignedIn): Promise<AccountInfo> {
    const actor = { ownerId: account.sub, isOperator: isOperatorRole(account.role) };
    await grantService.recordSignIn(account);
    const [capabilities, aiUsage] = await Promise.all([grantService.capabilitiesOf(actor), aiUsageService.usage(actor)]);
    return {
      id: account.sub,
      name: account.name ?? "",
      email: account.email ?? "",
      role: account.role ?? "",
      isOperator: actor.isOperator,
      capabilities,
      aiUsage
    };
  }
};
