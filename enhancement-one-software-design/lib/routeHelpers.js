/**
 * Shared plumbing for the API route handlers so each route only contains the
 * logic that is specific to it.
 */

import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "./rateLimit";
import { firstIssueMessage } from "./validation";

/** JSON error response in one consistent shape: { error: string }. */
export function errorResponse(message, status, headers) {
  return NextResponse.json({ error: message }, { status, headers });
}

/**
 * Reads and validates a JSON request body.
 * @param {Request} request
 * @param {import("zod").ZodTypeAny} schema
 * @returns {Promise<{data: any, response: null} | {data: null, response: Response}>}
 */
export async function parseBody(request, schema) {
  let json;
  try {
    json = await request.json();
  } catch {
    return { data: null, response: errorResponse("Request body must be valid JSON.", 400) };
  }

  const result = schema.safeParse(json);
  if (!result.success) {
    return { data: null, response: errorResponse(firstIssueMessage(result.error), 400) };
  }
  return { data: result.data, response: null };
}

/**
 * Applies a rate-limit rule for this client. Returns a 429 response when the
 * client is over the limit, otherwise null.
 * @param {Request} request
 * @param {string} name Route name used to namespace the counter.
 * @param {{max: number, windowMs: number}} rule
 * @returns {Response|null}
 */
export function enforceRateLimit(request, name, rule) {
  const result = checkRateLimit(`${name}:${getClientIp(request)}`, rule);
  if (result.allowed) return null;
  return errorResponse("You're submitting too quickly. Please wait a bit and try again.", 429, {
    "Retry-After": String(result.retryAfterSeconds),
  });
}

/** Postgres error code for a unique/primary key violation. */
export const UNIQUE_VIOLATION = "23505";
/** Postgres error code for a foreign key violation. */
export const FOREIGN_KEY_VIOLATION = "23503";
