"use client";

import { useCallback, useEffect, useState } from "react";
import { postJson } from "../../lib/api";
import { FLAGS_FETCH_LIMIT, REPORTS_FETCH_LIMIT, STORAGE_KEYS } from "../../lib/constants";
import { fromDb } from "../../lib/format";
import { countFlags } from "../../lib/stats";
import { supabase } from "../../lib/supabaseClient";

/** Reads the list of report IDs this browser has already flagged. */
function readFlaggedIds() {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.flaggedIds) || "[]");
  } catch {
    return [];
  }
}

function saveFlaggedIds(ids) {
  try {
    localStorage.setItem(STORAGE_KEYS.flaggedIds, JSON.stringify(ids));
  } catch {
    // localStorage unavailable. The flag is still recorded on the server.
  }
}

/**
 * Data access for pay reports and community flags.
 *
 * This hook owns everything page.js used to do inline: loading reports and
 * flag counts, tracking loading and error state, and submitting flags. The
 * components that render the data no longer talk to Supabase directly.
 *
 * @returns {{
 *   reports: Array<object>, loading: boolean, error: string|null,
 *   flagCounts: Record<string, number>, flaggedIds: string[],
 *   flagError: string|null, reload: () => Promise<void>,
 *   flagReport: (reportId: string) => Promise<void>
 * }}
 */
export function useReports() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [flagCounts, setFlagCounts] = useState({});
  const [flaggedIds, setFlaggedIds] = useState(readFlaggedIds);
  const [flagError, setFlagError] = useState(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [reportsResult, flagsResult] = await Promise.all([
        supabase.from("reports").select("*").order("created_at", { ascending: false }).limit(REPORTS_FETCH_LIMIT),
        supabase.from("report_flags").select("report_id").limit(FLAGS_FETCH_LIMIT),
      ]);

      if (reportsResult.error) throw reportsResult.error;

      setReports((reportsResult.data || []).map(fromDb));
      // Flags are optional: if that query fails the list still renders,
      // just without flag counts.
      setFlagCounts(countFlags(flagsResult.error ? [] : flagsResult.data));
      setError(null);
    } catch {
      setError("Couldn't load community data. Check your Supabase setup (see README).");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const flagReport = useCallback(
    async (reportId) => {
      if (flaggedIds.includes(reportId)) return;
      setFlagError(null);
      try {
        await postJson("/api/flags", { reportId });
        const updated = [...flaggedIds, reportId];
        setFlaggedIds(updated);
        saveFlaggedIds(updated);
        setFlagCounts((prev) => ({ ...prev, [reportId]: (prev[reportId] || 0) + 1 }));
      } catch (err) {
        setFlagError(err.message);
      }
    },
    [flaggedIds]
  );

  return { reports, loading, error, flagCounts, flaggedIds, flagError, reload, flagReport };
}
