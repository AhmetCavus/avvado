import type { ApiRoutes } from "@avvado/shared";
import { apiBase, auth } from "@/auth/auth";

export const clientRoutes: typeof ApiRoutes = {
  health: "/api/health",
  account: "/api/account",
  accountRequests: "/api/account/requests",
  adminAccounts: "/api/admin/accounts",
  adminRequests: "/api/admin/requests",
  dashboard: "/api/dashboard",
  documents: "/api/documents",
  documentAnalyses: "/api/document-analyses",
  documentSources: "/api/document-sources",
  todos: "/api/todos",
  categories: "/api/categories",
  processingJobs: "/api/processing-jobs",
  settings: "/api/settings",
  setup: "/api/setup"
};

/** The API refused the signed-in account (403); the message is the server's. */
export class ForbiddenError extends Error {
  readonly status = 403;
}

const forbiddenListeners = new Set<() => void>();

/** Hears every 403 from the API; returns a function to stop listening. */
export function onForbidden(listener: () => void): () => void {
  forbiddenListeners.add(listener);
  return () => {
    forbiddenListeners.delete(listener);
  };
}

async function send(path: string, init: RequestInit | undefined, forceRefresh: boolean): Promise<Response> {
  const token = await auth.getAccessToken({ forceRefresh });
  return fetch(`${apiBase}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers, Authorization: `Bearer ${token}` }
  });
}

/** Calls the API as the signed-in person. A rejected token is refreshed and tried once more. */
export async function request(path: string, init?: RequestInit): Promise<Response> {
  let response = await send(path, init, false);
  if (response.status === 401) {
    response = await send(path, init, true);
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    const message = body?.message ?? `The request failed (${response.status}).`;
    if (response.status === 403) {
      forbiddenListeners.forEach((listener) => listener());
      throw new ForbiddenError(message);
    }
    throw new Error(message);
  }
  return response;
}

export async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  return (await request(path, init)).json() as Promise<T>;
}
