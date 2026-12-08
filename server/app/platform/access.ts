import type { RequestParamHandler, Response } from "express";
import { accountOf, requireAccessToken } from "yappio";
import knownAccountModel, { type KnownAccountRecord } from "../models/knownAccount.model";

/** Folder sources and settings reach into the server's own files, so they are not for everyone. */
export const OPERATOR_ROLES = ["admin", "root"] as const;

/** Anyone signed in. Each person sees only records with their own `ownerId`. */
export const requirePerson = () => requireAccessToken();
export const requireOperator = () => requireAccessToken({ roles: [...OPERATOR_ROLES] });

export const ownerOf = (response: Response): string => accountOf(response).sub;

export const isOperatorRole = (role: string | undefined): boolean =>
  (OPERATOR_ROLES as readonly string[]).includes(role ?? "");

/** On whose behalf something happens, e.g. an SMB connection. */
export type Actor = { ownerId: string; isOperator: boolean };

/** The signed-in person of a request; operator status comes from the token. */
export const actorOf = (response: Response): Actor => {
  const { sub, role } = accountOf(response);
  return { ownerId: sub, isOperator: isOperatorRole(role) };
};

/**
 * For work without a request, such as watching a folder: operator status comes from the role the account had
 * at its last sign-in to avvado. An account avvado has never seen is no operator.
 */
export async function backgroundActor(ownerId: string): Promise<Actor> {
  const known = (await knownAccountModel.model.findOne({ ownerId }).lean()) as KnownAccountRecord | null;
  return { ownerId, isOperator: isOperatorRole(known?.role) };
}

/** Answers 404 for ids that cannot exist, which the database would reject with an error. */
export const knownId: RequestParamHandler = (_request, response, next, id) => {
  if (/^[0-9a-f]{24}$/.test(String(id))) {
    next();
    return;
  }
  response.status(404).json({ message: "not found" });
};
