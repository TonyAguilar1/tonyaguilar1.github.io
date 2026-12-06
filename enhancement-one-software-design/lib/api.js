/**
 * Browser-side helper for calling this app's API routes.
 *
 * Every write in the UI goes through postJson, so network failures, rate
 * limits, and validation errors are all handled the same way and always
 * produce a message that can be shown to the user.
 */

export class ApiError extends Error {
  /**
   * @param {string} message Safe to show to the user.
   * @param {number} status HTTP status, or 0 when the request never completed.
   */
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const NETWORK_MESSAGE = "Couldn't reach the server. Check your connection and try again.";
const GENERIC_MESSAGE = "Something went wrong. Try again in a moment.";

/**
 * POSTs JSON to an API route and returns the parsed response body.
 * @param {string} path e.g. "/api/reports"
 * @param {object} body
 * @returns {Promise<any>}
 * @throws {ApiError} with a user-facing message on any failure.
 */
export async function postJson(path, body) {
  let response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(NETWORK_MESSAGE, 0);
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // Non-JSON body (for example an HTML error page); handled below.
  }

  if (!response.ok) {
    throw new ApiError(payload?.error || GENERIC_MESSAGE, response.status);
  }
  return payload;
}
