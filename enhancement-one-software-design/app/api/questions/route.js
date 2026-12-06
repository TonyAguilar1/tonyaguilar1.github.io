/**
 * POST /api/questions
 *
 * Posts a new question to the Q&A board after rate limiting and validation.
 */

import { NextResponse } from "next/server";
import { RATE_LIMITS } from "../../../lib/constants";
import { generateQuestionId } from "../../../lib/ids";
import { enforceRateLimit, errorResponse, parseBody } from "../../../lib/routeHelpers";
import { getServerSupabase } from "../../../lib/supabaseServer";
import { questionSchema } from "../../../lib/validation";

export async function POST(request) {
  const { data, response } = await parseBody(request, questionSchema);
  if (response) return response;

  const limited = enforceRateLimit(request, "questions", RATE_LIMITS.question);
  if (limited) return limited;

  try {
    const supabase = getServerSupabase();
    const row = { id: generateQuestionId(), title: data.title, body: data.body, city: data.city };
    const { error } = await supabase.from("qa_questions").insert(row);

    if (error) {
      console.error("question insert failed:", error.message);
      return errorResponse("Couldn't post your question. Try again in a moment.", 502);
    }
    return NextResponse.json({ id: row.id }, { status: 201 });
  } catch (err) {
    console.error("questions route error:", err);
    return errorResponse("Couldn't post your question. Try again in a moment.", 500);
  }
}
