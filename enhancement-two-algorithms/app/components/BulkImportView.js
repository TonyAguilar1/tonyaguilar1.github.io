"use client";

import { useState } from "react";
import { postJson } from "../../lib/api";
import {
  BLOCK_TYPES,
  DAY_TYPES,
  MAX_BATCH_ROWS,
  MAX_BATCHES_PER_HOUR,
  MAX_SCREENSHOTS_PER_UPLOAD,
  RECENT_DUPLICATE_WINDOW_DAYS,
  REPORTS_FETCH_LIMIT,
  STORAGE_KEYS,
} from "../../lib/constants";
import { plural } from "../../lib/format";
import { toCents, toMinutes } from "../../lib/money";
import { dedupeOffers, markDuplicates, parseOffersText } from "../../lib/offersParser";
import { supabase } from "../../lib/supabaseClient";
import { compactInputStyle as inputStyle, FONTS, TOKENS } from "../../lib/theme";
import { ErrorBanner, SubmitMessage } from "./ui";

const ONE_HOUR_MS = 60 * 60 * 1000;
const ONE_DAY_MS = 24 * ONE_HOUR_MS;

// The browser-side throttle below is only a courtesy so the user gets an
// immediate message. The real limit is enforced per IP by POST /api/reports.
function getRecentSubmitTimestamps() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.bulkSubmits);
    const list = raw ? JSON.parse(raw) : [];
    const cutoff = Date.now() - ONE_HOUR_MS;
    return list.filter((t) => t > cutoff);
  } catch {
    return [];
  }
}

function recordSubmitTimestamp() {
  try {
    const recent = getRecentSubmitTimestamps();
    recent.push(Date.now());
    localStorage.setItem(STORAGE_KEYS.bulkSubmits, JSON.stringify(recent));
  } catch {
    // localStorage unavailable. The server-side limit still applies.
  }
}

/** A row is ready to submit when it is checked and has every required value. */
function isSubmittable(row) {
  return row.include && row.city && row.warehouse && toMinutes(row.blockLength) > 0 && toCents(row.pay) > 0;
}

/**
 * Looks up recent reports for the given warehouses so likely duplicates can be
 * pre-unchecked. A failed lookup is not fatal: the review table still shows,
 * just without duplicate warnings.
 * @param {string[]} warehouseCodes
 * @returns {Promise<{rows: Array<object>, failed: boolean}>}
 */
async function fetchRecentReports(warehouseCodes) {
  if (warehouseCodes.length === 0) return { rows: [], failed: false };
  const cutoff = new Date(Date.now() - RECENT_DUPLICATE_WINDOW_DAYS * ONE_DAY_MS).toISOString();
  try {
    const { data, error } = await supabase
      .from("reports")
      .select("warehouse, city, pay, block_length, created_at")
      .in("warehouse", warehouseCodes)
      .gte("created_at", cutoff)
      .limit(REPORTS_FETCH_LIMIT);
    if (error) throw error;
    return { rows: data || [], failed: false };
  } catch {
    return { rows: [], failed: true };
  }
}

/**
 * Bulk import from Flex "Offers" screenshots: OCR in the browser, parse the
 * text, let the user review every row, then submit the batch through the API.
 * The parsing itself lives in lib/offersParser.js.
 * @param {{onImported?: () => void}} props
 */
export default function BulkImportView({ onImported }) {
  const [files, setFiles] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [rows, setRows] = useState([]);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState(null);

  async function handleFiles(e) {
    const selected = Array.from(e.target.files || []).slice(0, MAX_SCREENSHOTS_PER_UPLOAD);
    setFiles(selected);
    setRows([]);
    setError(null);
    setNotice(null);
    setSubmitMsg(null);
  }

  async function runOcr() {
    if (files.length === 0) return;
    setProcessing(true);
    setError(null);
    setNotice(null);
    setRows([]);

    try {
      const Tesseract = (await import("tesseract.js")).default;
      const allParsed = [];

      for (let i = 0; i < files.length; i++) {
        setProgressText(`Reading screenshot ${i + 1} of ${files.length}…`);
        const {
          data: { text },
        } = await Tesseract.recognize(files[i], "eng");
        const parsed = parseOffersText(text);
        allParsed.push(...parsed);
      }

      if (allParsed.length === 0) {
        setError(
          "Couldn't detect any offers in these screenshots. Make sure they're clear, uncropped shots of the Offers list, then try again."
        );
        return; // the finally block below resets the progress state
      }

      // Collapse exact duplicates within this same batch — easy to end up
      // with the same offer twice if screenshots overlap.
      let deduped = dedupeOffers(allParsed);
      const collapsedCount = allParsed.length - deduped.length;

      // Cap total rows per submission so one upload can't flood the board.
      let cappedNote = null;
      if (deduped.length > MAX_BATCH_ROWS) {
        cappedNote = `Found ${deduped.length} offers, but only the first ${MAX_BATCH_ROWS} are shown — submit this batch, then upload the rest separately.`;
        deduped = deduped.slice(0, MAX_BATCH_ROWS);
      }

      // Check against recently-submitted data for likely duplicates (same
      // warehouse/city/pay/length posted in the last few days) and default
      // those to unchecked so they need a deliberate re-check to include.
      setProgressText("Checking for duplicates against recent data…");
      const warehouseCodes = [...new Set(deduped.map((r) => r.warehouse))];
      const recent = await fetchRecentReports(warehouseCodes);

      // One Set of fingerprints from the recent rows: O(n + m) instead of
      // comparing every offer with every stored report.
      const finalRows = markDuplicates(deduped, recent.rows).map((r, idx) => ({
        ...r,
        key: `${idx}-${Date.now()}`,
        include: !r.isDuplicate,
      }));

      const duplicateCount = finalRows.filter((r) => r.isDuplicate).length;
      const notices = [];
      if (collapsedCount > 0) notices.push(`Merged ${collapsedCount} duplicate ${plural(collapsedCount, "offer")} found within this upload.`);
      if (duplicateCount > 0) notices.push(`${duplicateCount} ${plural(duplicateCount, "offer")} look like they may already be in the database and were left unchecked.`);
      if (recent.failed) notices.push("Couldn't check these against recent submissions, so look for duplicates yourself before submitting.");
      if (cappedNote) notices.push(cappedNote);
      if (notices.length > 0) setNotice(notices.join(" "));

      setRows(finalRows);
    } catch {
      setError("Something went wrong reading the images. Try again, or enter these manually instead.");
    } finally {
      setProcessing(false);
      setProgressText("");
    }
  }

  function updateRow(key, patch) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  async function handleSubmit() {
    const recentSubmits = getRecentSubmitTimestamps();
    if (recentSubmits.length >= MAX_BATCHES_PER_HOUR) {
      setSubmitMsg({
        type: "error",
        text: `You've submitted ${MAX_BATCHES_PER_HOUR} batches in the last hour. Please wait a bit before submitting more — this keeps the data trustworthy for everyone.`,
      });
      return;
    }

    const toSubmit = rows.filter(isSubmittable);
    if (toSubmit.length === 0) {
      setSubmitMsg({ type: "error", text: "Nothing selected to submit — check at least one row with valid data." });
      return;
    }

    setSubmitting(true);
    try {
      const reports = toSubmit.map((r) => ({
        warehouse: r.warehouse,
        city: r.city,
        // Sent as typed; the server converts to exact cents and minutes.
        blockLength: String(r.blockLength),
        pay: String(r.pay),
        dayType: r.dayType,
        surge: Boolean(r.surge),
        blockType: r.blockType,
      }));
      const { ids } = await postJson("/api/reports", { reports });

      recordSubmitTimestamp();
      setSubmitMsg({ type: "success", text: `Imported ${ids.length} ${plural(ids.length, "block")}. Thanks for the batch!` });
      setRows([]);
      setFiles([]);
      if (onImported) onImported();
    } catch (err) {
      setSubmitMsg({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  const selectedCount = rows.filter((r) => r.include).length;

  return (
    <div style={{ background: TOKENS.panel, border: `1px solid ${TOKENS.panelEdge}`, borderRadius: 8, padding: 20 }}>
      <div style={{ fontSize: 13.5, color: TOKENS.muted, marginBottom: 14, lineHeight: 1.5 }}>
        Upload one or more screenshots of your Flex "Offers" screen. This reads the text off the image automatically —
        review and fix anything before it's submitted, since automatic reading isn't always perfect.
      </div>

      <input type="file" accept="image/*" multiple onChange={handleFiles} style={{ marginBottom: 12, fontSize: 13.5 }} />

      {files.length > 0 && rows.length === 0 && !processing && (
        <button
          type="button"
          onClick={runOcr}
          style={{
            display: "block",
            padding: "10px 18px",
            fontFamily: FONTS.display,
            fontWeight: 600,
            fontSize: 13.5,
            letterSpacing: 0.4,
            textTransform: "uppercase",
            background: TOKENS.yellow,
            border: "none",
            borderRadius: 5,
            cursor: "pointer",
            marginBottom: 12,
          }}
        >
          Read {files.length} {plural(files.length, "screenshot")}
        </button>
      )}

      {processing && <div style={{ fontSize: 13.5, color: TOKENS.muted, marginBottom: 12 }}>{progressText}</div>}

      <ErrorBanner message={error} style={{ marginBottom: 12 }} />

      {rows.length > 0 && (
        <div>
          <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>
            Found {rows.length} {plural(rows.length, "offer")} — review before submitting:
          </div>

          {notice && (
            <div style={{ background: TOKENS.warnBg, border: `1px solid ${TOKENS.warnEdge}`, color: TOKENS.warnText, padding: "8px 12px", borderRadius: 6, fontSize: 12.5, marginBottom: 10, lineHeight: 1.5 }}>
              {notice}
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "20px repeat(6, 1fr) 1.3fr", gap: 6, padding: "0 4px 6px", fontSize: 10.5, fontWeight: 700, color: TOKENS.muted, textTransform: "uppercase" }}>
            <div></div>
            <div>City</div>
            <div>Code</div>
            <div>Type</div>
            <div>Hrs</div>
            <div>Pay</div>
            <div>Day/Time</div>
            <div>Parsed time (verify)</div>
          </div>

          <div style={{ maxHeight: 420, overflowY: "auto", marginBottom: 14 }}>
            {rows.map((r) => (
              <div
                key={r.key}
                style={{
                  display: "grid",
                  gridTemplateColumns: "20px repeat(6, 1fr) 1.3fr",
                  gap: 6,
                  alignItems: "center",
                  padding: "8px 4px",
                  borderBottom: `1px solid ${TOKENS.panelEdge}`,
                  background: r.isDuplicate ? TOKENS.errorBg : r.dayTypeUncertain ? TOKENS.warnBg : "transparent",
                  fontSize: 12.5,
                }}
              >
                <input type="checkbox" aria-label="Include this row" checked={r.include} onChange={(e) => updateRow(r.key, { include: e.target.checked })} />
                <input style={inputStyle} value={r.city} onChange={(e) => updateRow(r.key, { city: e.target.value })} placeholder="City" />
                <input style={inputStyle} value={r.warehouse} onChange={(e) => updateRow(r.key, { warehouse: e.target.value })} placeholder="Code" />
                <select style={inputStyle} value={r.blockType} onChange={(e) => updateRow(r.key, { blockType: e.target.value })}>
                  {BLOCK_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <input
                  style={inputStyle}
                  type="number"
                  step="0.25"
                  value={r.blockLength}
                  onChange={(e) => updateRow(r.key, { blockLength: e.target.value })}
                  placeholder="Hrs"
                />
                <input style={inputStyle} type="number" value={r.pay} onChange={(e) => updateRow(r.key, { pay: e.target.value })} placeholder="Pay" />
                <select style={inputStyle} value={r.dayType} onChange={(e) => updateRow(r.key, { dayType: e.target.value })}>
                  {DAY_TYPES.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
                <div style={{ fontSize: 11, color: r.isDuplicate ? TOKENS.red : r.dayTypeUncertain ? TOKENS.warnAccent : TOKENS.muted, lineHeight: 1.3 }}>
                  {r.day ? `${r.day} · ` : ""}
                  {r.startTime}–{r.endTime}
                  {r.isDuplicate && <div style={{ fontWeight: 700 }}>⚠ possible duplicate — unchecked</div>}
                  {!r.isDuplicate && r.dayTypeUncertain && <div style={{ fontWeight: 700 }}>⚠ couldn't read AM/PM — check this</div>}
                </div>
              </div>
            ))}
          </div>

          <div style={{ fontSize: 11.5, color: TOKENS.muted, marginBottom: 12 }}>
            Yellow rows had unclear AM/PM text and defaulted to "Weekday AM." Red rows look like they may already exist in
            the database. Check the time shown against your screenshot before submitting either kind.
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            style={{
              padding: "10px 20px",
              fontFamily: FONTS.display,
              fontWeight: 600,
              fontSize: 14,
              letterSpacing: 0.4,
              textTransform: "uppercase",
              background: TOKENS.ink,
              color: "#fff",
              border: "none",
              borderRadius: 5,
              cursor: submitting ? "default" : "pointer",
              opacity: submitting ? 0.7 : 1,
            }}
          >
            {submitting ? "Submitting…" : `Submit ${selectedCount} ${plural(selectedCount, "block")}`}
          </button>
        </div>
      )}

      <SubmitMessage message={submitMsg} />
    </div>
  );
}
