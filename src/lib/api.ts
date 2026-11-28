import { ZodError } from "zod";
import { AppError, RateLimitedError } from "@/lib/errors";

/** Standard JSON envelope: { data } on success, { error: { code, message, details? } } on failure. */
export function ok<T>(data: T, status = 200): Response {
  return Response.json({ data }, { status });
}

export function toErrorResponse(error: unknown): Response {
  if (error instanceof ZodError) {
    return Response.json(
      { error: { code: "VALIDATION_ERROR", message: "The request is not valid.", details: error.flatten() } },
      { status: 400 },
    );
  }

  if (error instanceof AppError) {
    const headers: HeadersInit = {};
    if (error instanceof RateLimitedError) headers["Retry-After"] = String(error.retryAfterSeconds);
    return Response.json(
      { error: { code: error.code, message: error.message, details: error.details } },
      { status: error.status, headers },
    );
  }

  // Unknown errors are logged server-side and never leaked to the client.
  console.error("[api] unhandled error", error);
  return Response.json(
    { error: { code: "INTERNAL_ERROR", message: "Something went wrong on our side." } },
    { status: 500 },
  );
}

/** Wrap a route handler so thrown errors become consistent JSON responses. */
export function withApi<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      return toErrorResponse(error);
    }
  };
}
