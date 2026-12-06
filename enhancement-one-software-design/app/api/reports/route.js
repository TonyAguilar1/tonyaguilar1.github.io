/**
 * POST /api/reports
 *
 * Accepts either one report ({ report }) from the manual form or a batch
 * ({ reports: [...] }) from the screenshot importer. The request is rate
 * limited per IP, validated with Zod, given server-generated IDs, and only
 * then inserted.
 */

import { NextResponse } from "next/server";
import { RATE_LIMITS } from "../../../lib/constants";
import { generateReportId } from "../../../lib/ids";
import { enforceRateLimit, errorResponse, parseBody, UNIQUE_VIOLATION } from "../../../lib/routeHelpers";
import { getServerSupabase } from "../../../lib/supabaseServer";
import { reportRequestSchema, toReportRow } from "../../../lib/validation";

const MAX_ID_ATTEMPTS = 3;

/** Builds rows with fresh IDs, making sure IDs are unique within the batch. */
function buildRows(reports) {
  const used = new Set();
  return reports.map((report) => {
    let id = generateReportId(report.warehouse);
    while (used.has(id)) id = generateReportId(report.warehouse);
    used.add(id);
    return toReportRow(report, id);
  });
}

export async function POST(request) {
  const { data, response } = await parseBody(request, reportRequestSchema);
  if (response) return response;

  const isBatch = Array.isArray(data.reports);
  const reports = isBatch ? data.reports : [data.report];

  const limited = isBatch
    ? enforceRateLimit(request, "reports:bulk", RATE_LIMITS.bulkReport)
    : enforceRateLimit(request, "reports:single", RATE_LIMITS.singleReport);
  if (limited) return limited;

  try {
    const supabase = getServerSupabase();

    // The short ID format can collide with an existing row. Retry with new
    // IDs a few times before giving up.
    for (let attempt = 1; attempt <= MAX_ID_ATTEMPTS; attempt++) {
      const rows = buildRows(reports);
      const { error } = await supabase.from("reports").insert(rows);

      if (!error) {
        return NextResponse.json({ ids: rows.map((r) => r.id) }, { status: 201 });
      }
      if (error.code !== UNIQUE_VIOLATION) {
        console.error("reports insert failed:", error.message);
        return errorResponse("Couldn't save right now. Try again in a moment.", 502);
      }
    }
    return errorResponse("Couldn't save right now. Try again in a moment.", 503);
  } catch (err) {
    console.error("reports route error:", err);
    return errorResponse("Couldn't save right now. Try again in a moment.", 500);
  }
}
