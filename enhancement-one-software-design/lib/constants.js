/**
 * Application constants.
 *
 * Every "magic number" and option list that used to be duplicated across the
 * view files lives here, so the browser code, the API routes, and the tests all
 * read the same values.
 */

// ── Stations ────────────────────────────────────────────────────────────────
// Curated known stations per city. "Other" is appended in the UI as a fallback
// for stations that have not been added yet.
//
// lat/lng are best-effort estimates based on the street/area of each address,
// not precise geocoding, so map pin placement is approximate. The "Open in
// Google Maps" link in each popup uses the exact address string instead.
export const CITY_WAREHOUSES = {
  "San Antonio, TX": [
    {
      code: "VTX7",
      program: "Sub Same-Day",
      address: "2218 Corner Ridge, Suite 148, San Antonio, TX 78219",
      lat: 29.427,
      lng: -98.418,
    },
    {
      code: "DSX8",
      program: "Amazon.com",
      address: "11602 Tech Com Dr, San Antonio, TX 78233",
      lat: 29.51,
      lng: -98.335,
    },
    { code: "UTX8", program: "Amazon Fresh", address: null, lat: null, lng: null },
    { code: "QTX3", program: "Amazon.com", address: null, lat: null, lng: null },
    {
      code: "C067",
      program: "Whole Foods (Alamo Heights)",
      address: "255 E Basse Rd, Ste 130, San Antonio, TX 78209",
      lat: 29.4772,
      lng: -98.4739,
    },
  ],
  "Von Ormy, TX": [
    {
      code: "DSX5",
      program: "Amazon.com",
      address: "11503 Interstate 35 Access Rd, Von Ormy, TX 78073",
      lat: 29.245,
      lng: -98.56,
    },
  ],
  "Schertz, TX": [
    {
      code: "DSX9",
      program: "Amazon.com",
      address: "1150 Schwab Rd, Schertz, TX 78132",
      lat: 29.62,
      lng: -98.15,
    },
  ],
};

export const CITY_CENTERS = {
  "San Antonio, TX": [29.4241, -98.4936],
  "Von Ormy, TX": [29.2138, -98.5975],
  "Schertz, TX": [29.5522, -98.2925],
};

export const DEFAULT_MAP_CENTER = CITY_CENTERS["San Antonio, TX"];

export const OTHER_OPTION = "Other";
export const CITY_OPTIONS = [...Object.keys(CITY_WAREHOUSES), OTHER_OPTION];

// ── Report options ──────────────────────────────────────────────────────────
export const BLOCK_TYPES = [
  "Amazon.com (Standard)",
  "Sub Same-Day",
  "Amazon Fresh",
  "Whole Foods Market",
  "Prime Now / Logistics",
  OTHER_OPTION,
];

export const DAY_TYPES = ["Weekday AM", "Weekday PM", "Weekend", "Holiday", "Overnight"];
export const DEFAULT_DAY_TYPE = DAY_TYPES[0];

// ── Validation limits ───────────────────────────────────────────────────────
// These mirror the Row Level Security checks in supabase/schema.sql and
// supabase/migration_002_wiki_qa.sql. The API routes enforce them first so the
// user gets a specific message instead of a generic database rejection.
export const LIMITS = {
  warehouseMaxLength: 30,
  cityMaxLength: 60,
  blockTypeMaxLength: 40,
  payMaxExclusive: 1000,
  blockLengthMaxHours: 12,
  questionTitleMinLength: 3,
  questionTitleMaxLength: 150,
  qaBodyMaxLength: 2000,
  idMaxLength: 40,
};

// ── Calculator ──────────────────────────────────────────────────────────────
// IRS standard mileage rate in dollars per mile. Update both values together
// when the IRS publishes a new rate.
export const IRS_MILEAGE_RATE = 0.7;
export const IRS_MILEAGE_RATE_YEAR = 2026;
export const DEFAULT_MPG = "24";
export const DEFAULT_GAS_PRICE = "3.10";

// ── Data loading ────────────────────────────────────────────────────────────
export const REPORTS_FETCH_LIMIT = 500;
export const FLAGS_FETCH_LIMIT = 2000;
export const QUESTIONS_FETCH_LIMIT = 300;
export const ANSWERS_FETCH_LIMIT = 1000;

// ── Community flagging ──────────────────────────────────────────────────────
// Entries flagged at least this many times are dimmed in the browse list.
export const FLAG_HIDE_THRESHOLD = 3;

// ── Bulk import ─────────────────────────────────────────────────────────────
export const MAX_SCREENSHOTS_PER_UPLOAD = 15;
export const MAX_BATCH_ROWS = 30;
export const MAX_BATCHES_PER_HOUR = 2;
export const RECENT_DUPLICATE_WINDOW_DAYS = 4;

// ── Server-side rate limits (per client IP) ─────────────────────────────────
const ONE_HOUR_MS = 60 * 60 * 1000;
export const RATE_LIMITS = {
  singleReport: { max: 20, windowMs: ONE_HOUR_MS },
  bulkReport: { max: MAX_BATCHES_PER_HOUR, windowMs: ONE_HOUR_MS },
  flag: { max: 30, windowMs: ONE_HOUR_MS },
  question: { max: 5, windowMs: ONE_HOUR_MS },
  answer: { max: 20, windowMs: ONE_HOUR_MS },
};

// ── Browser storage keys ────────────────────────────────────────────────────
export const STORAGE_KEYS = {
  flaggedIds: "flexRatesFlaggedIds",
  bulkSubmits: "flexRatesBulkSubmits",
};
