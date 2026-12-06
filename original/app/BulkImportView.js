"use client";

import { useState } from "react";
import { supabase } from "../lib/supabaseClient";

const TOKENS = {
  ink: "#1C2024",
  panel: "#F8F7F2",
  panelEdge: "#D8D5CB",
  yellow: "#F5B700",
  blue: "#2C4A7C",
  green: "#3D8361",
  red: "#C1443A",
  muted: "#6B6F73",
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "8px 10px",
  fontSize: 13.5,
  border: `1.5px solid ${TOKENS.panelEdge}`,
  borderRadius: 5,
  background: "#fff",
  color: TOKENS.ink,
  outline: "none",
};

const MAX_BATCH_ROWS = 30;
const MAX_BATCHES_PER_HOUR = 2;
const RECENT_DUPLICATE_WINDOW_DAYS = 4;

const BLOCK_TYPES = [
  "Amazon.com (Standard)",
  "Sub Same-Day",
  "Amazon Fresh",
  "Whole Foods Market",
  "Prime Now / Logistics",
  "Other",
];

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function genId(warehouse) {
  const code = (warehouse || "BLK").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) || "BLK";
  const n = Math.floor(1000 + Math.random() * 9000);
  return `${code}-${n}`;
}

function normalizeCity(rawCity) {
  const c = (rawCity || "").toLowerCase();
  if (c.includes("san antonio")) return "San Antonio, TX";
  if (c.includes("von ormy")) return "Von Ormy, TX";
  if (c.includes("schertz")) return "Schertz, TX";
  return (rawCity || "").trim();
}

// A loose "fingerprint" used to spot the same offer appearing twice — either
// because two overlapping screenshots were uploaded together, or because the
// exact same offer already exists in the database from a recent upload.
function offerKey(r) {
  return `${r.warehouse}|${r.city}|${r.startTime}|${r.endTime}|${r.pay}`.toLowerCase();
}

function getRecentSubmitTimestamps() {
  try {
    const raw = localStorage.getItem("flexRatesBulkSubmits");
    const list = raw ? JSON.parse(raw) : [];
    const cutoff = Date.now() - 60 * 60 * 1000;
    return list.filter((t) => t > cutoff);
  } catch {
    return [];
  }
}

function recordSubmitTimestamp() {
  try {
    const recent = getRecentSubmitTimestamps();
    recent.push(Date.now());
    localStorage.setItem("flexRatesBulkSubmits", JSON.stringify(recent));
  } catch {
    // localStorage unavailable — throttle just won't persist across reloads, not critical.
  }
}

function mapProgramToBlockType(rawProgram) {
  const p = (rawProgram || "").toLowerCase();
  if (p.includes("sub same-day") || p.includes("same-day") || p.includes("same day")) return "Sub Same-Day";
  if (p.includes("fresh")) return "Amazon Fresh";
  if (p.includes("whole foods")) return "Whole Foods Market";
  if (p.includes("logistics") || p.includes("prime now")) return "Prime Now / Logistics";
  if (p.includes("amazon.com")) return "Amazon.com (Standard)";
  return "Other";
}

function inferDayType(dayName, startTime) {
  const isWeekend = dayName === "Saturday" || dayName === "Sunday";
  if (isWeekend) return "Weekend";
  // Normalize common OCR artifacts around AM/PM (stray periods, spaces,
  // stray characters) before matching, since misreads here were silently
  // defaulting everything to "Weekday AM" regardless of actual time.
  const cleaned = (startTime || "")
    .toUpperCase()
    .replace(/[.\s]/g, "")
    .replace(/[^0-9:APM]/g, "");
  const match = cleaned.match(/(\d{1,2}):(\d{2})(AM|PM)/);
  if (!match) return null; // unknown — don't silently guess
  let hour = parseInt(match[1], 10);
  const meridiem = match[3];
  if (meridiem === "AM" && hour === 12) hour = 0;
  if (meridiem === "PM" && hour !== 12) hour += 12;
  return hour < 12 ? "Weekday AM" : "Weekday PM";
}

// Parses the raw OCR text of one Amazon Flex "Offers" screenshot into a list
// of candidate block entries. Tuned to the layout: a date header line, then
// repeating cards of [warehouse/program line, time range line, duration + pay].
// Because OCR line-splitting isn't always perfectly clean, this scans a small
// window of lines after each detected warehouse header rather than assuming
// a fixed number of lines per card.
function parseOffersText(rawText) {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const codeRe = /\(([A-Za-z0-9]{3,6})\)/;
  const timeRe = /(\d{1,2}:\d{2}\s*[APap]\.?\s*[Mm]\.?)\s*-\s*(\d{1,2}:\d{2}\s*[APap]\.?\s*[Mm]\.?)/;
  const durationRe = /(\d+)\s*hr(?:\s*(\d+)\s*min)?/i;
  const payRe = /\$\s?(\d+(?:\.\d{1,2})?)/;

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
    if (codeMatch && dashIndex > -1) {
      const code = codeMatch[1].toUpperCase();
      const rawCity = line.slice(0, codeMatch.index).trim();
      const program = line.slice(dashIndex + 1).trim();

      let timeMatch = null;
      let durMatch = null;
      let payMatch = null;

      for (let j = i + 1; j < Math.min(i + 6, lines.length); j++) {
        const l2 = lines[j];
        // Stop scanning early if we've hit the next card's header.
        if (j > i + 1 && codeRe.test(l2) && l2.includes("-")) break;
        if (!timeMatch) timeMatch = l2.match(timeRe);
        if (!durMatch) durMatch = l2.match(durationRe);
        if (!payMatch) payMatch = l2.match(payRe);
      }

      if (timeMatch && durMatch && payMatch) {
        const hrs = parseInt(durMatch[1], 10);
        const mins = durMatch[2] ? parseInt(durMatch[2], 10) : 0;
        const blockLength = Math.round((hrs + mins / 60) * 100) / 100;
        const pay = parseFloat(payMatch[1]);
        const inferredDayType = inferDayType(currentDay, timeMatch[1]);

        results.push({
          city: normalizeCity(rawCity),
          warehouse: code,
          blockType: mapProgramToBlockType(program),
          day: currentDay,
          startTime: timeMatch[1],
          endTime: timeMatch[2],
          blockLength,
          pay,
          dayType: inferredDayType || "Weekday AM",
          dayTypeUncertain: inferredDayType === null,
          surge: false,
        });
      }
    }
  }

  return results;
}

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
    const selected = Array.from(e.target.files || []).slice(0, 15);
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
        setProcessing(false);
        setProgressText("");
        return;
      }

      // Collapse exact duplicates within this same batch — easy to end up
      // with the same offer twice if screenshots overlap.
      const seen = new Map();
      allParsed.forEach((r) => {
        const key = offerKey(r);
        if (!seen.has(key)) seen.set(key, r);
      });
      let deduped = Array.from(seen.values());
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
      const cutoff = new Date(Date.now() - RECENT_DUPLICATE_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
      let existingReports = [];
      if (warehouseCodes.length > 0) {
        const { data } = await supabase
          .from("reports")
          .select("warehouse, city, pay, block_length, created_at")
          .in("warehouse", warehouseCodes)
          .gte("created_at", cutoff)
          .limit(500);
        existingReports = data || [];
      }

      const finalRows = deduped.map((r, idx) => {
        const isDuplicate = existingReports.some(
          (e) =>
            e.warehouse === r.warehouse &&
            e.city === r.city &&
            Number(e.pay) === Number(r.pay) &&
            Number(e.block_length) === Number(r.blockLength)
        );
        return {
          ...r,
          key: `${idx}-${Date.now()}`,
          include: !isDuplicate,
          isDuplicate,
        };
      });

      const duplicateCount = finalRows.filter((r) => r.isDuplicate).length;
      const notices = [];
      if (collapsedCount > 0) notices.push(`Merged ${collapsedCount} duplicate offer${collapsedCount === 1 ? "" : "s"} found within this upload.`);
      if (duplicateCount > 0) notices.push(`${duplicateCount} offer${duplicateCount === 1 ? "" : "s"} look like they may already be in the database and were left unchecked.`);
      if (cappedNote) notices.push(cappedNote);
      if (notices.length > 0) setNotice(notices.join(" "));

      setRows(finalRows);
    } catch (err) {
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

    const toSubmit = rows.filter((r) => r.include && r.city && r.warehouse && r.blockLength && r.pay);
    if (toSubmit.length === 0) {
      setSubmitMsg({ type: "error", text: "Nothing selected to submit — check at least one row with valid data." });
      return;
    }

    setSubmitting(true);
    const newRows = toSubmit.map((r) => ({
      id: genId(r.warehouse),
      warehouse: r.warehouse.toUpperCase(),
      city: r.city,
      block_length: parseFloat(r.blockLength),
      pay: parseFloat(r.pay),
      day_type: r.dayType,
      surge: r.surge,
      block_type: r.blockType === "Other" ? null : r.blockType,
    }));

    const { error: insertError } = await supabase.from("reports").insert(newRows);

    if (insertError) {
      setSubmitMsg({ type: "error", text: "Couldn't save these blocks. Try again in a moment." });
    } else {
      recordSubmitTimestamp();
      setSubmitMsg({ type: "success", text: `Imported ${newRows.length} block${newRows.length === 1 ? "" : "s"}. Thanks for the batch!` });
      setRows([]);
      setFiles([]);
      if (onImported) onImported();
    }
    setSubmitting(false);
  }

  return (
    <div style={{ background: TOKENS.panel, border: `1px solid ${TOKENS.panelEdge}`, borderRadius: 8, padding: 20 }}>
      <div style={{ fontSize: 13.5, color: TOKENS.muted, marginBottom: 14, lineHeight: 1.5 }}>
        Upload one or more screenshots of your Flex "Offers" screen. This reads the text off the image automatically —
        review and fix anything before it's submitted, since automatic reading isn't always perfect.
      </div>

      <input type="file" accept="image/*" multiple onChange={handleFiles} style={{ marginBottom: 12, fontSize: 13.5 }} />

      {files.length > 0 && rows.length === 0 && !processing && (
        <button
          onClick={runOcr}
          style={{
            display: "block",
            padding: "10px 18px",
            fontFamily: "'Oswald', sans-serif",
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
          Read {files.length} screenshot{files.length === 1 ? "" : "s"}
        </button>
      )}

      {processing && <div style={{ fontSize: 13.5, color: TOKENS.muted, marginBottom: 12 }}>{progressText}</div>}

      {error && (
        <div style={{ background: "#FDECEA", border: `1px solid ${TOKENS.red}`, color: TOKENS.red, padding: "10px 14px", borderRadius: 6, fontSize: 13.5, marginBottom: 12 }}>
          {error}
        </div>
      )}

      {rows.length > 0 && (
        <div>
          <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>
            Found {rows.length} offer{rows.length === 1 ? "" : "s"} — review before submitting:
          </div>

          {notice && (
            <div style={{ background: "#FFF7E0", border: "1px solid #E8C766", color: "#8A6800", padding: "8px 12px", borderRadius: 6, fontSize: 12.5, marginBottom: 10, lineHeight: 1.5 }}>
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
                  background: r.isDuplicate ? "#FDECEA" : r.dayTypeUncertain ? "#FFF7E0" : "transparent",
                  fontSize: 12.5,
                }}
              >
                <input type="checkbox" checked={r.include} onChange={(e) => updateRow(r.key, { include: e.target.checked })} />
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
                  <option>Weekday AM</option>
                  <option>Weekday PM</option>
                  <option>Weekend</option>
                  <option>Holiday</option>
                  <option>Overnight</option>
                </select>
                <div style={{ fontSize: 11, color: r.isDuplicate ? TOKENS.red : r.dayTypeUncertain ? "#B98900" : TOKENS.muted, lineHeight: 1.3 }}>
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
            onClick={handleSubmit}
            disabled={submitting}
            style={{
              padding: "10px 20px",
              fontFamily: "'Oswald', sans-serif",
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
            {submitting ? "Submitting…" : `Submit ${rows.filter((r) => r.include).length} block${rows.filter((r) => r.include).length === 1 ? "" : "s"}`}
          </button>
        </div>
      )}

      {submitMsg && (
        <div style={{ marginTop: 12, fontSize: 13.5, color: submitMsg.type === "error" ? TOKENS.red : TOKENS.green, fontWeight: 500 }}>
          {submitMsg.text}
        </div>
      )}
    </div>
  );
}
