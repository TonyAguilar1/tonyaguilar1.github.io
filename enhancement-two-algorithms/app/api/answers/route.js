/**
 * POST /api/answers
 *
 * Posts an answer to an existing question after rate limiting and validation.
 */

import { NextResponse } from "next/server";
import { RATE_LIMITS } from "../../../lib/constants";
import { generateAnswerId } from "../../../lib/ids";
import { enforceRateLimit, errorResponse, FOREIGN_KEY_VIOLATION, parseBody } from "../../../lib/routeHelpers";
import { getServerSupabase } from "../../../lib/supabaseServer";
import { answerSchema } from "../../../lib/validation";

export async function POST(request) {
  const { data, response } = await parseBody(request, answerSchema);
  if (response) return response;

  const limited = enforceRateLimit(request, "answers", RATE_LIMITS.answer);
  if (limited) return limited;

  try {
    const supabase = getServerSupabase();
    const row = { id: generateAnswerId(), question_id: data.questionId, body: data.body };
    const { error } = await supabase.from("qa_answers").insert(row);

    if (error) {
      if (error.code === FOREIGN_KEY_VIOLATION) return errorResponse("That question no longer exists.", 404);
      console.error("answer insert failed:", error.message);
      return errorResponse("Couldn't post your answer. Try again in a moment.", 502);
    }
    return NextResponse.json({ id: row.id }, { status: 201 });
  } catch (err) {
    console.error("answers route error:", err);
    return errorResponse("Couldn't post your answer. Try again in a moment.", 500);
  }
}
