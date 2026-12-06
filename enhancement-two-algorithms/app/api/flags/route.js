/**
 * POST /api/flags
 *
 * Records one community flag against a report. Rate limited per IP so a single
 * client cannot flag every entry on the board.
 */

import { NextResponse } from "next/server";
import { RATE_LIMITS } from "../../../lib/constants";
import { generateFlagId } from "../../../lib/ids";
import { enforceRateLimit, errorResponse, FOREIGN_KEY_VIOLATION, parseBody } from "../../../lib/routeHelpers";
import { getServerSupabase } from "../../../lib/supabaseServer";
import { flagSchema } from "../../../lib/validation";

export async function POST(request) {
  const { data, response } = await parseBody(request, flagSchema);
  if (response) return response;

  const limited = enforceRateLimit(request, "flags", RATE_LIMITS.flag);
  if (limited) return limited;

  try {
    const supabase = getServerSupabase();
    const { error } = await supabase.from("report_flags").insert({ id: generateFlagId(), report_id: data.reportId });

    if (error) {
      if (error.code === FOREIGN_KEY_VIOLATION) return errorResponse("That entry no longer exists.", 404);
      console.error("flag insert failed:", error.message);
      return errorResponse("Couldn't record your flag. Try again in a moment.", 502);
    }
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error("flags route error:", err);
    return errorResponse("Couldn't record your flag. Try again in a moment.", 500);
  }
}
