/**
 * ID generation for every table.
 *
 * The original code had four separate generators (two different genId
 * functions for reports, an inline one for flags, genQId and genAId). They are
 * replaced by the helpers below, and IDs are now created on the server inside
 * the API routes instead of in the browser.
 *
 * The ID format itself is unchanged on purpose. The small random range for
 * report IDs is a known collision risk that is scheduled for the algorithms
 * and data structures enhancement; for now the reports API route retries when
 * the database reports a duplicate key.
 */

/**
 * Returns a random integer with exactly `digits` digits (no leading zero).
 * @param {number} digits
 * @param {() => number} [random] Injectable for tests.
 * @returns {number}
 */
export function randomDigits(digits, random = Math.random) {
  const min = 10 ** (digits - 1);
  const span = 9 * min;
  return Math.floor(min + random() * span);
}

/**
 * Builds the short prefix used in report IDs from a warehouse code.
 * Non-alphanumeric characters are dropped; empty input falls back to "BLK".
 * @param {string} warehouse
 * @returns {string}
 */
export function warehousePrefix(warehouse) {
  const cleaned = String(warehouse || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4);
  return cleaned || "BLK";
}

/** @returns {string} e.g. "DSX8-4821" */
export function generateReportId(warehouse, random = Math.random) {
  return `${warehousePrefix(warehouse)}-${randomDigits(4, random)}`;
}

/** @returns {string} e.g. "FLAG-481223" */
export function generateFlagId(random = Math.random) {
  return `FLAG-${randomDigits(6, random)}`;
}

/** @returns {string} e.g. "Q-48122" */
export function generateQuestionId(random = Math.random) {
  return `Q-${randomDigits(5, random)}`;
}

/** @returns {string} e.g. "A-48122" */
export function generateAnswerId(random = Math.random) {
  return `A-${randomDigits(5, random)}`;
}
