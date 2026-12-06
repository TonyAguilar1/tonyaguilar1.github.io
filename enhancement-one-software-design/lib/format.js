/**
 * Small formatting and mapping helpers shared by the views.
 */

/**
 * Human-friendly age of a timestamp ("just now", "5h ago", "3d ago").
 * @param {string} iso ISO-8601 timestamp
 * @param {number} [now] Current time in ms, injectable for tests.
 * @returns {string}
 */
export function timeAgo(iso, now = Date.now()) {
  const diff = now - new Date(iso).getTime();
  const hrs = Math.floor(diff / (1000 * 60 * 60));
  if (hrs < 1) return "just now";
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

/**
 * Maps a Supabase `reports` row (snake_case) to the shape the UI uses
 * (camelCase).
 * @param {object} row
 * @returns {{id: string, warehouse: string, city: string, blockLength: number,
 *   pay: number, dayType: string, surge: boolean, blockType: string|null,
 *   createdAt: string}}
 */
export function fromDb(row) {
  return {
    id: row.id,
    warehouse: row.warehouse,
    city: row.city,
    blockLength: Number(row.block_length),
    pay: Number(row.pay),
    dayType: row.day_type,
    surge: row.surge,
    blockType: row.block_type || null,
    createdAt: row.created_at,
  };
}

/**
 * Simple pluralizer for UI strings: plural(2, "block") -> "blocks".
 * @param {number} count
 * @param {string} word
 * @returns {string}
 */
export function plural(count, word) {
  return count === 1 ? word : `${word}s`;
}

/**
 * Stable numeric seed derived from a string, used for the decorative barcode
 * and for placing map pins that have no confirmed coordinates.
 * @param {string} str
 * @param {number} [start]
 * @returns {number}
 */
export function seedFromString(str, start = 0) {
  return String(str)
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), start);
}

/**
 * Deterministic pseudo-random generator (linear congruential). The same seed
 * always yields the same sequence, which keeps renders stable.
 * @param {number} seed
 * @returns {() => number} Function returning values in [0, 1).
 */
export function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}
