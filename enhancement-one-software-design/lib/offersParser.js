/**
 * Parsing for the bulk screenshot import.
 *
 * These functions were previously private helpers inside BulkImportView.js,
 * mixed in with React state and rendering, and had no tests. They are pure
 * (text in, data out), so they now live here with a test suite.
 */

import { OTHER_OPTION } from "./constants";

export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/**
 * Normalizes OCR city text to one of the known city names when possible.
 * Extend this as more cities are added to CITY_WAREHOUSES.
 * @param {string} rawCity
 * @returns {string}
 */
export function normalizeCity(rawCity) {
  const c = (rawCity || "").toLowerCase();
  if (c.includes("san antonio")) return "San Antonio, TX";
  if (c.includes("von ormy")) return "Von Ormy, TX";
  if (c.includes("schertz")) return "Schertz, TX";
  return (rawCity || "").trim();
}

/**
 * Maps the program text on an offer card to one of BLOCK_TYPES.
 * @param {string} rawProgram
 * @returns {string}
 */
export function mapProgramToBlockType(rawProgram) {
  const p = (rawProgram || "").toLowerCase();
  if (p.includes("sub same-day") || p.includes("same-day") || p.includes("same day")) return "Sub Same-Day";
  if (p.includes("fresh")) return "Amazon Fresh";
  if (p.includes("whole foods")) return "Whole Foods Market";
  if (p.includes("logistics") || p.includes("prime now")) return "Prime Now / Logistics";
  if (p.includes("amazon.com")) return "Amazon.com (Standard)";
  return OTHER_OPTION;
}

/**
 * Infers the day/time category from a day name and a start time string.
 * Returns null when the AM/PM text cannot be read, so the caller can flag the
 * row for review instead of silently guessing.
 * @param {string|null} dayName
 * @param {string} startTime e.g. "3:30 PM"
 * @returns {"Weekend"|"Weekday AM"|"Weekday PM"|null}
 */
export function inferDayType(dayName, startTime) {
  if (dayName === "Saturday" || dayName === "Sunday") return "Weekend";
  // Strip common OCR artifacts around AM/PM (stray periods, spaces, stray
  // characters) before matching.
  const cleaned = (startTime || "")
    .toUpperCase()
    .replace(/[.\s]/g, "")
    .replace(/[^0-9:APM]/g, "");
  const match = cleaned.match(/(\d{1,2}):(\d{2})(AM|PM)/);
  if (!match) return null;
  let hour = parseInt(match[1], 10);
  const meridiem = match[3];
  if (meridiem === "AM" && hour === 12) hour = 0;
  if (meridiem === "PM" && hour !== 12) hour += 12;
  return hour < 12 ? "Weekday AM" : "Weekday PM";
}

/**
 * A loose fingerprint used to spot the same offer appearing twice in one
 * upload (for example from overlapping screenshots).
 * @param {{warehouse: string, city: string, startTime: string, endTime: string, pay: number}} offer
 * @returns {string}
 */
export function offerKey(offer) {
  return `${offer.warehouse}|${offer.city}|${offer.startTime}|${offer.endTime}|${offer.pay}`.toLowerCase();
}

/**
 * Removes duplicate offers within one batch, keeping the first occurrence.
 * @param {Array<object>} offers
 * @returns {Array<object>}
 */
export function dedupeOffers(offers) {
  const seen = new Map();
  offers.forEach((offer) => {
    const key = offerKey(offer);
    if (!seen.has(key)) seen.set(key, offer);
  });
  return Array.from(seen.values());
}

/**
 * True when a parsed offer matches a recently stored report on warehouse,
 * city, pay, and block length.
 * @param {{warehouse: string, city: string, pay: number, blockLength: number}} offer
 * @param {Array<{warehouse: string, city: string, pay: number|string, block_length: number|string}>} existingReports
 * @returns {boolean}
 */
export function isLikelyDuplicate(offer, existingReports) {
  return (existingReports || []).some(
    (e) =>
      e.warehouse === offer.warehouse &&
      e.city === offer.city &&
      Number(e.pay) === Number(offer.pay) &&
      Number(e.block_length) === Number(offer.blockLength)
  );
}

/**
 * Parses the raw OCR text of one Amazon Flex "Offers" screenshot into a list
 * of candidate block entries.
 *
 * Expected layout: a date header line, then repeating cards of
 * [city (CODE) - program line, time range line, duration + pay]. OCR does not
 * always split lines cleanly, so after each detected card header this scans a
 * small window of following lines instead of assuming a fixed line count.
 *
 * @param {string} rawText
 * @returns {Array<{city: string, warehouse: string, blockType: string, day: string|null,
 *   startTime: string, endTime: string, blockLength: number, pay: number,
 *   dayType: string, dayTypeUncertain: boolean, surge: boolean}>}
 */
export function parseOffersText(rawText) {
  const lines = String(rawText || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const codeRe = /\(([A-Za-z0-9]{3,6})\)/;
  const timeRe = /(\d{1,2}:\d{2}\s*[APap]\.?\s*[Mm]\.?)\s*-\s*(\d{1,2}:\d{2}\s*[APap]\.?\s*[Mm]\.?)/;
  const durationRe = /(\d+)\s*hr(?:\s*(\d+)\s*min)?/i;
  const payRe = /\$\s?(\d+(?:\.\d{1,2})?)/;
  const LOOKAHEAD_LINES = 5;

  let currentDay = null;
  const results = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const dayMatch = DAY_NAMES.find((d) => line.toLowerCase().startsWith(d.toLowerCase()));
    if (dayMatch && /\d{1,2}\/\d{1,2}/.test(line)) {
      currentDay = dayMatch;
      continue;
    }

    const codeMatch = line.match(codeRe);
    const dashIndex = line.indexOf("-", codeMatch ? codeMatch.index : -1);
    if (!codeMatch || dashIndex === -1) continue;

    const code = codeMatch[1].toUpperCase();
    const rawCity = line.slice(0, codeMatch.index).trim();
    const program = line.slice(dashIndex + 1).trim();

    let timeMatch = null;
    let durMatch = null;
    let payMatch = null;

    for (let j = i + 1; j < Math.min(i + 1 + LOOKAHEAD_LINES, lines.length); j++) {
      const next = lines[j];
      // Stop early if we have reached the next card's header.
      if (j > i + 1 && codeRe.test(next) && next.includes("-")) break;
      if (!timeMatch) timeMatch = next.match(timeRe);
      if (!durMatch) durMatch = next.match(durationRe);
      if (!payMatch) payMatch = next.match(payRe);
    }

    if (!timeMatch || !durMatch || !payMatch) continue;

    const hrs = parseInt(durMatch[1], 10);
    const mins = durMatch[2] ? parseInt(durMatch[2], 10) : 0;
    const blockLength = Math.round((hrs + mins / 60) * 100) / 100;
    const inferredDayType = inferDayType(currentDay, timeMatch[1]);

    results.push({
      city: normalizeCity(rawCity),
      warehouse: code,
      blockType: mapProgramToBlockType(program),
      day: currentDay,
      startTime: timeMatch[1],
      endTime: timeMatch[2],
      blockLength,
      pay: parseFloat(payMatch[1]),
      dayType: inferredDayType || "Weekday AM",
      dayTypeUncertain: inferredDayType === null,
      surge: false,
    });
  }

  return results;
}
