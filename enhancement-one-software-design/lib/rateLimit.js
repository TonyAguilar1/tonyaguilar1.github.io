/**
 * Per-client rate limiting for the API routes.
 *
 * A sliding-window counter kept in memory: for each key (route + IP) we store
 * the timestamps of recent requests and reject once the window is full.
 *
 * Known limit: the store lives in the memory of one server process. On a
 * serverless host each instance keeps its own counts and they reset on a cold
 * start, so this slows down abuse but is not a hard guarantee. Swapping the
 * Map for a shared store (for example Redis) would close that gap without
 * changing the callers.
 */

const store = new Map();
const MAX_KEYS = 5000;

/**
 * Records a hit for `key` and reports whether it is allowed.
 * @param {string} key Usually `${routeName}:${ip}`.
 * @param {{max: number, windowMs: number}} rule
 * @param {number} [now] Current time in ms, injectable for tests.
 * @returns {{allowed: boolean, remaining: number, retryAfterSeconds: number}}
 */
export function checkRateLimit(key, rule, now = Date.now()) {
  const windowStart = now - rule.windowMs;
  const recent = (store.get(key) || []).filter((t) => t > windowStart);

  if (recent.length >= rule.max) {
    store.set(key, recent);
    const retryAfterSeconds = Math.max(1, Math.ceil((recent[0] + rule.windowMs - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recent.push(now);
  store.set(key, recent);
  if (store.size > MAX_KEYS) pruneExpired(now, rule.windowMs);
  return { allowed: true, remaining: rule.max - recent.length, retryAfterSeconds: 0 };
}

/** Drops keys with no hits inside the window so the Map cannot grow forever. */
function pruneExpired(now, windowMs) {
  for (const [key, hits] of store) {
    if (hits.every((t) => t <= now - windowMs)) store.delete(key);
  }
}

/**
 * Best-effort client IP from proxy headers (Vercel sets x-forwarded-for).
 * @param {Request} request
 * @returns {string}
 */
export function getClientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

/** Clears all counters. Used by tests. */
export function resetRateLimits() {
  store.clear();
}
