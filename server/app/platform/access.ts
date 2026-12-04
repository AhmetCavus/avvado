import { Router, type RequestParamHandler, type Response } from "express";
import { accountOf, requireAccessToken } from "yappio";
import type { AccountInfo } from "@avvado/shared";

/** Folder sources and settings reach into the server's own files, so they are not for everyone. */
export const OPERATOR_ROLES = ["admin", "root"] as const;

/** Anyone signed in. Each person sees only records with their own `ownerId`. */
export const requirePerson = () => requireAccessToken();
export const requireOperator = () => requireAccessToken({ roles: [...OPERATOR_ROLES] });

export const ownerOf = (response: Response): string => accountOf(response).sub;

/** Answers 404 for ids that cannot exist, which the database would reject with an error. */
export const knownId: RequestParamHandler = (_request, response, next, id) => {
  if (/^[0-9a-f]{24}$/.test(String(id))) {
    next();
    return;
  }
  response.status(404).json({ message: "not found" });
};

export function createAccountRoutes() {
  const router = Router();
  router.get("/", requirePerson(), (_, response) => {
    const { sub, name, email, role } = accountOf(response);
    const account: AccountInfo = {
      id: sub,
      name: name ?? "",
      email: email ?? "",
      role,
      isOperator: (OPERATOR_ROLES as readonly string[]).includes(role)
    };
    response.json(account);
  });
  return router;
}
