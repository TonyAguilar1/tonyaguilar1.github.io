/**
 * Supabase client for the API routes (server only).
 *
 * If SUPABASE_SERVICE_ROLE_KEY is set, the server uses it, which will let the
 * public insert policies be removed in the database enhancement so that all
 * writes must pass through the validated, rate-limited routes. Without it the
 * server falls back to the public anon key and the existing policies.
 *
 * Never import this file from a client component: the service role key must
 * not reach the browser.
 */

import { createClient } from "@supabase/supabase-js";

let cached = null;

/** @returns {import("@supabase/supabase-js").SupabaseClient} */
export function getServerSupabase() {
  if (cached) return cached;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("Supabase environment variables are missing. See .env.local.example.");
  }

  cached = createClient(url, key, { auth: { persistSession: false } });
  return cached;
}
