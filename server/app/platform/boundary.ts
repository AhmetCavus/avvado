import type { Express, RequestHandler } from "express";

/**
 * Only avvado's own sites may call the API from a browser. Yappio installs a wildcard CORS policy
 * in its constructor, so this runs first and restores the exact origin before headers are sent.
 */
export function boundary(allowedOrigins: readonly string[]): RequestHandler {
  return (request, response, next) => {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Origin");
    const origin = request.headers.origin;
    if (origin && !allowedOrigins.includes(origin)) {
      response.status(403).json({ message: "origin denied" });
      return;
    }
    const writeHead = response.writeHead;
    response.writeHead = function (...args: Parameters<typeof writeHead>) {
      response.removeHeader("Access-Control-Allow-Origin");
      if (origin) {
        response.setHeader("Access-Control-Allow-Origin", origin);
      }
      return writeHead.apply(response, args);
    } as typeof writeHead;
    if (request.method === "OPTIONS") {
      response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
      response.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
      response.sendStatus(204);
      return;
    }
    next();
  };
}

export function installBoundaryFirst(server: Express, allowedOrigins: readonly string[]): void {
  server.use(boundary(allowedOrigins));
  // Express 5 keeps no internal layers in the router stack, so the front is index 0.
  const stack = server.router.stack as unknown[];
  stack.unshift(...stack.splice(-1));
}
