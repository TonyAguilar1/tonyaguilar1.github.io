"use client";

/**
 * Small presentational building blocks reused across the views.
 * None of these hold state or fetch data.
 */

import { FONTS, TOKENS } from "../../lib/theme";

/** Headline number card used in the stats bar. */
export function StatCard({ label, value, sub }) {
  return (
    <div
      style={{
        background: TOKENS.panel,
        border: `1px solid ${TOKENS.panelEdge}`,
        borderRadius: 6,
        padding: "14px 16px",
        flex: 1,
        minWidth: 140,
      }}
    >
      <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.8, color: TOKENS.muted, fontWeight: 600 }}>
        {label}
      </div>
      <div style={{ fontFamily: FONTS.mono, fontSize: 24, fontWeight: 600, marginTop: 4 }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: TOKENS.muted, marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

/** Underlined tab used for Browse / Log / Calculator. */
export function TabButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      style={{
        fontFamily: FONTS.display,
        fontWeight: 600,
        fontSize: 14,
        letterSpacing: 0.5,
        textTransform: "uppercase",
        padding: "10px 18px",
        border: "none",
        borderBottom: active ? `3px solid ${TOKENS.yellow}` : "3px solid transparent",
        background: "transparent",
        color: active ? TOKENS.ink : TOKENS.muted,
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}

/** Small filled/outlined toggle used for the Manual / Import switch. */
export function ToggleButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      style={{
        padding: "7px 14px",
        fontFamily: FONTS.display,
        fontWeight: 600,
        fontSize: 12.5,
        letterSpacing: 0.4,
        textTransform: "uppercase",
        borderRadius: 5,
        border: active ? "none" : `1.5px solid ${TOKENS.panelEdge}`,
        background: active ? TOKENS.yellow : "transparent",
        color: TOKENS.ink,
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}

/** Labeled form field wrapper. */
export function Field({ label, children }) {
  return (
    <label style={{ display: "block", marginBottom: 14 }}>
      <div
        style={{
          fontSize: 12.5,
          fontWeight: 600,
          color: TOKENS.muted,
          marginBottom: 5,
          textTransform: "uppercase",
          letterSpacing: 0.4,
        }}
      >
        {label}
      </div>
      {children}
    </label>
  );
}

/** Label/value line in the calculator results. */
export function ResultRow({ label, value, highlight, sub }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
      <div>
        <span style={{ fontSize: 13.5, color: TOKENS.muted }}>{label}</span>
        {sub && <div style={{ fontSize: 11, color: TOKENS.muted }}>{sub}</div>}
      </div>
      <span
        style={{
          fontFamily: FONTS.mono,
          fontWeight: 600,
          fontSize: highlight ? 18 : 15,
          color: highlight ? TOKENS.green : TOKENS.ink,
        }}
      >
        {value}
      </span>
    </div>
  );
}

/** Red banner for load failures. Renders nothing when there is no message. */
export function ErrorBanner({ message, style }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      style={{
        background: TOKENS.errorBg,
        border: `1px solid ${TOKENS.red}`,
        color: TOKENS.red,
        padding: "10px 14px",
        borderRadius: 6,
        fontSize: 13.5,
        ...style,
      }}
    >
      {message}
    </div>
  );
}

/**
 * Inline success/error line shown under a form after submitting.
 * @param {{message: {type: "error"|"success", text: string} | null}} props
 */
export function SubmitMessage({ message }) {
  if (!message) return null;
  return (
    <div
      role={message.type === "error" ? "alert" : "status"}
      style={{ marginTop: 12, fontSize: 13.5, color: message.type === "error" ? TOKENS.red : TOKENS.green, fontWeight: 500 }}
    >
      {message.text}
    </div>
  );
}

/** Muted one-line placeholder for loading and empty states. */
export function MutedNote({ children }) {
  return <div style={{ color: TOKENS.muted, fontSize: 14, padding: "20px 0" }}>{children}</div>;
}
