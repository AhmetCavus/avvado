import express, { json, type Router } from "express";
import type { AddressInfo } from "node:net";
import type { SignedIn } from "../../app/features/access/grant.service";

/** Who a test request is: the `x-test-account` header holds the account as JSON. */
export const whoFromHeader = (response: express.Response): SignedIn => response.locals.account as SignedIn;

/** Serves routers on a free port; `call` sends a request as the given account. */
export async function serve(mounts: Record<string, Router>) {
  const app = express();
  app.use(json());
  app.use((request, response, next) => {
    const header = request.header("x-test-account");
    response.locals.account = header ? JSON.parse(header) : undefined;
    next();
  });
  for (const [path, router] of Object.entries(mounts)) {
    app.use(path, router);
  }
  app.use((error: Error, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
    response.status(500).json({ message: error.message });
  });
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const call = async (account: SignedIn, method: string, path: string, body?: unknown) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-test-account": JSON.stringify(account) },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : undefined };
  };

  return { call, close: () => new Promise((resolve) => server.close(resolve)) };
}
