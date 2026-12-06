"use client";

import { useState } from "react";
import { postJson } from "../../lib/api";
import {
  BLOCK_TYPES,
  CITY_OPTIONS,
  CITY_WAREHOUSES,
  DAY_TYPES,
  DEFAULT_DAY_TYPE,
  LIMITS,
  OTHER_OPTION,
} from "../../lib/constants";
import { toCents, toMinutes } from "../../lib/money";
import { mapProgramToBlockType } from "../../lib/offersParser";
import { FONTS, inputStyle, TOKENS } from "../../lib/theme";
import { Field, SubmitMessage } from "./ui";

const EMPTY_FORM = {
  citySelect: CITY_OPTIONS[0],
  customCity: "",
  warehouseSelect: "",
  customWarehouse: "",
  blockType: "",
  blockLength: "",
  pay: "",
  dayType: DEFAULT_DAY_TYPE,
  surge: false,
};

/**
 * Turns the raw form state into the payload for POST /api/reports.
 * Pay and block length are sent exactly as typed (strings); the server
 * converts them to integer cents and minutes, so no float is ever created.
 * Exported so the "Other" city/warehouse rules can be unit tested.
 * @param {typeof EMPTY_FORM} form
 */
export function buildReportPayload(form) {
  const usingCustomCity = form.citySelect === OTHER_OPTION;
  const usingCustomWarehouse = usingCustomCity || form.warehouseSelect === OTHER_OPTION;
  return {
    city: usingCustomCity ? form.customCity.trim() : form.citySelect,
    warehouse: usingCustomWarehouse ? form.customWarehouse.trim().toUpperCase() : form.warehouseSelect,
    blockLength: String(form.blockLength).trim(),
    pay: String(form.pay).trim(),
    dayType: form.dayType,
    surge: form.surge,
    blockType: form.blockType || null,
  };
}

/**
 * Manual "Log a block" form.
 * The browser does a quick completeness check for fast feedback; the real
 * validation and rate limiting happen in the API route.
 *
 * @param {{onLogged?: () => void}} props onLogged runs after a successful save.
 */
export default function LogBlockForm({ onLogged }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState(null);

  const usingCustomCity = form.citySelect === OTHER_OPTION;
  const availableWarehouses = usingCustomCity ? [] : CITY_WAREHOUSES[form.citySelect] || [];
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  function handleWarehouseChange(e) {
    const code = e.target.value;
    const match = availableWarehouses.find((w) => w.code === code);
    // Pre-fill the block type from the station's program. Station programs are
    // free text ("Amazon.com", "Whole Foods (Alamo Heights)"), so they are
    // mapped onto the fixed BLOCK_TYPES list instead of being copied as-is.
    const suggestedType = match ? mapProgramToBlockType(match.program) : form.blockType;
    setForm({ ...form, warehouseSelect: code, blockType: suggestedType });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitMsg(null);

    const payload = buildReportPayload(form);
    if (!payload.warehouse || !payload.city || !(toMinutes(payload.blockLength) > 0) || !(toCents(payload.pay) > 0)) {
      setSubmitMsg({ type: "error", text: "Fill in warehouse, city, block length, and pay to submit." });
      return;
    }

    setSubmitting(true);
    try {
      const { ids } = await postJson("/api/reports", { report: payload });
      // Keep the city so logging several blocks in a row is quick.
      setForm({ ...EMPTY_FORM, citySelect: form.citySelect, customCity: form.customCity });
      setSubmitMsg({ type: "success", text: `Logged as ${ids[0]}. Thanks for keeping the data honest.` });
      if (onLogged) onLogged();
    } catch (err) {
      setSubmitMsg({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      style={{ background: TOKENS.panel, border: `1px solid ${TOKENS.panelEdge}`, borderRadius: 8, padding: 20, maxWidth: 480 }}
    >
      <Field label="City">
        <select
          style={inputStyle}
          value={form.citySelect}
          onChange={(e) => setForm({ ...form, citySelect: e.target.value, warehouseSelect: "" })}
        >
          {CITY_OPTIONS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </Field>

      {usingCustomCity && (
        <Field label="City name">
          <input
            style={inputStyle}
            placeholder="e.g. New Braunfels, TX"
            maxLength={LIMITS.cityMaxLength}
            value={form.customCity}
            onChange={set("customCity")}
          />
        </Field>
      )}

      <Field label="Warehouse / station">
        <select style={inputStyle} value={form.warehouseSelect} onChange={handleWarehouseChange} disabled={usingCustomCity}>
          <option value="" disabled>
            Select a station...
          </option>
          {availableWarehouses.map((w) => (
            <option key={w.code} value={w.code}>
              {w.code} — {w.program}
            </option>
          ))}
          <option value={OTHER_OPTION}>Other / not listed</option>
        </select>
      </Field>

      {(form.warehouseSelect === OTHER_OPTION || usingCustomCity) && (
        <Field label="Warehouse / station code">
          <input
            style={inputStyle}
            placeholder="e.g. DBX4"
            maxLength={LIMITS.warehouseMaxLength}
            value={form.customWarehouse}
            onChange={set("customWarehouse")}
          />
        </Field>
      )}

      <Field label="Block type / program">
        <select style={inputStyle} value={form.blockType} onChange={set("blockType")}>
          <option value="" disabled>
            Select a block type...
          </option>
          {BLOCK_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </Field>

      <div style={{ display: "flex", gap: 12 }}>
        <div style={{ flex: 1 }}>
          <Field label="Block length (hrs)">
            <input
              style={inputStyle}
              type="number"
              min="0"
              max={LIMITS.blockLengthMaxMinutes / 60}
              step="0.5"
              placeholder="4"
              value={form.blockLength}
              onChange={set("blockLength")}
            />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Block pay ($)">
            <input style={inputStyle} type="number" min="0" step="1" placeholder="85" value={form.pay} onChange={set("pay")} />
          </Field>
        </div>
      </div>

      <Field label="Day / time type">
        <select style={inputStyle} value={form.dayType} onChange={set("dayType")}>
          {DAY_TYPES.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </Field>

      <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 18, fontSize: 14 }}>
        <input type="checkbox" checked={form.surge} onChange={(e) => setForm({ ...form, surge: e.target.checked })} />
        This was a surge / boosted rate
      </label>

      <button
        type="submit"
        disabled={submitting}
        style={{
          width: "100%",
          padding: "12px 0",
          fontFamily: FONTS.display,
          fontWeight: 600,
          fontSize: 15,
          letterSpacing: 0.5,
          textTransform: "uppercase",
          background: TOKENS.yellow,
          border: "none",
          borderRadius: 5,
          cursor: submitting ? "default" : "pointer",
          opacity: submitting ? 0.7 : 1,
        }}
      >
        {submitting ? "Logging…" : "Log this block"}
      </button>

      <SubmitMessage message={submitMsg} />

      <div style={{ fontSize: 11.5, color: TOKENS.muted, marginTop: 14, lineHeight: 1.5 }}>
        Submissions are anonymous and visible to everyone using this page. Don't include your name or account details.
      </div>
    </form>
  );
}
