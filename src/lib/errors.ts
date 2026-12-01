import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";

export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "BAD_REQUEST"
  | "INTERNAL";

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, status?: number, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status ?? STATUS_BY_CODE[code];
    this.details = details;
  }
}

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION_ERROR: 422,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  BAD_REQUEST: 400,
  INTERNAL: 500,
};

export function notFound(resource = "Resource"): AppError {
  return new AppError("NOT_FOUND", `${resource} not found`);
}

export function forbidden(message = "You do not have permission to perform this action"): AppError {
  return new AppError("FORBIDDEN", message);
}

export function unauthorized(message = "Sign in to continue"): AppError {
  return new AppError("UNAUTHENTICATED", message);
}

export function conflict(message: string, details?: unknown): AppError {
  return new AppError("CONFLICT", message, 409, details);
}

export function validationError(message: string, details?: unknown): AppError {
  return new AppError("VALIDATION_ERROR", message, 422, details);
}

/** Convert any thrown value into the public, consistent API error envelope. */
export function errorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details !== undefined ? { details: error.details } : {}),
        },
      },
      { status: error.status },
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "The request payload is invalid",
          details: error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
      },
      { status: 422 },
    );
  }

  // Never leak stack traces or infrastructure details to clients.
  console.error("[wigoh] unhandled error", error);
  return NextResponse.json(
    { error: { code: "INTERNAL", message: "An unexpected error occurred" } },
    { status: 500 },
  );
}

export async function apiRoute(handler: () => Promise<Response>): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    return errorResponse(error);
  }
}

export async function parseJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new AppError("BAD_REQUEST", "Request body must be valid JSON");
  }
  const result = schema.safeParse(body);
  if (!result.success) {
    throw validationError(
      "The request payload is invalid",
      result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    );
  }
  return result.data;
}

/**
 * Cookie-based authentication is paired with a same-origin check on mutations.
 * This blocks the residual CSRF surface not covered by SameSite=Lax.
 */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (!origin) return; // Non-browser clients omit Origin; SameSite still scopes the cookie.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return;
  try {
    const originHost = new URL(origin).host;
    if (originHost !== host) {
      throw forbidden("Cross-origin request rejected");
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw forbidden("Invalid request origin");
  }
}

export function jsonResponse<T>(
  data: T,
  init?: { status?: number; meta?: Record<string, unknown>; headers?: HeadersInit },
): NextResponse {
  return NextResponse.json(
    { data, ...(init?.meta ? { meta: init.meta } : {}) },
    {
      status: init?.status ?? 200,
      headers: {
        "Cache-Control": "private, no-store",
        ...(init?.headers ?? {}),
      },
    },
  );
}
