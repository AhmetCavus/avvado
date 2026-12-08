import type { ErrorRequestHandler } from "express";
import { logger } from "../utils/logger";

/** An answer other than success, thrown by a controller or a service: its status and the message shown. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/** The value, or a 404 `<what> not found` when there is none. */
export function found<T>(value: T | null | undefined | false, what: string): T {
  if (!value) {
    throw new HttpError(404, `${what} not found`);
  }
  return value;
}

/**
 * Runs a service call whose errors are the person's input: any error becomes a 400 with its message, as these
 * routes have always answered. An HttpError keeps its own status.
 */
export async function asBadRequest<T>(work: () => Promise<T>, fallback: string): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof HttpError) {
      throw error;
    }
    throw new HttpError(400, error instanceof Error ? error.message : fallback);
  }
}

/**
 * Answers every error from the API's controllers. Express 5 hands rejected async handlers here, so controllers
 * only throw. Mounted once after the API routes.
 */
export const apiErrors: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  if (error instanceof HttpError) {
    response.status(error.status).json({ message: error.message });
    return;
  }
  // Errors from Express itself, such as the body parsers, carry a status; their message is not for the client.
  const status = (error as { status?: number }).status ?? 500;
  if (status === 500) {
    logger.error("Request failed", error instanceof Error ? error.message : "unknown error");
  }
  response.status(status).json({
    message: status === 413 ? "This file is too large." : status < 500 ? "Invalid request." : "Something went wrong."
  });
};
