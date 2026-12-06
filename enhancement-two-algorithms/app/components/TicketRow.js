"use client";

import { useMemo } from "react";
import { FLAG_HIDE_THRESHOLD } from "../../lib/constants";
import { seededRandom, seedFromString, timeAgo } from "../../lib/format";
import { formatCents, formatHourly, formatMinutes } from "../../lib/money";
import { FONTS, TOKENS } from "../../lib/theme";

/** Decorative barcode whose pattern is derived from the report ID. */
function BarcodeStrip({ seed = 1 }) {
  const bars = useMemo(() => {
    const rand = seededRandom(seed);
    return Array.from({ length: 14 }, () => (rand() > 0.5 ? 3 : 1.5));
  }, [seed]);
  return (
    <div style={{ display: "flex", gap: 2, alignItems: "stretch", height: "100%", padding: "10px 6px" }}>
      {bars.map((w, i) => (
        <div key={i} style={{ width: w, background: TOKENS.ink, opacity: 0.85, borderRadius: 1 }} />
      ))}
    </div>
  );
}

function Badge({ children, style, title }) {
  return (
    <span title={title} style={{ fontSize: 10.5, fontWeight: 700, padding: "1px 6px", borderRadius: 3, ...style }}>
      {children}
    </span>
  );
}

/**
 * One pay report in the Browse list, styled like a ticket stub.
 * @param {{r: object, flagCount?: number, flagged?: boolean, outlier?: boolean,
 *   onFlag?: (id: string) => void}} props outlier marks a rate far from the
 *   station's usual pay (see detectOutliers in lib/stats.js).
 */
export default function TicketRow({ r, flagCount = 0, flagged = false, outlier = false, onFlag }) {
  const heavilyFlagged = flagCount >= FLAG_HIDE_THRESHOLD;

  return (
    <div
      data-testid="ticket-row"
      style={{
        display: "grid",
        gridTemplateColumns: "34px 1fr auto",
        background: heavilyFlagged ? TOKENS.errorBg : TOKENS.panel,
        border: `1px solid ${heavilyFlagged ? TOKENS.red : TOKENS.panelEdge}`,
        borderRadius: 6,
        overflow: "hidden",
        marginBottom: 10,
        opacity: heavilyFlagged ? 0.75 : 1,
      }}
    >
      <div style={{ background: "#fff", borderRight: `1.5px dashed ${TOKENS.panelEdge}` }}>
        <BarcodeStrip seed={seedFromString(r.id)} />
      </div>

      <div style={{ padding: "12px 14px", minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontFamily: FONTS.display, fontWeight: 600, fontSize: 15, letterSpacing: 0.3 }}>{r.warehouse}</span>
          <span style={{ fontSize: 12.5, color: TOKENS.muted, fontFamily: FONTS.mono }}>{r.id}</span>
          {r.surge && (
            <Badge style={{ background: TOKENS.yellow, color: TOKENS.ink, letterSpacing: 0.5, textTransform: "uppercase" }}>
              Surge
            </Badge>
          )}
          {r.blockType && (
            <Badge style={{ fontWeight: 600, background: "#fff", border: `1px solid ${TOKENS.panelEdge}`, color: TOKENS.blue }}>
              {r.blockType}
            </Badge>
          )}
          {outlier && !heavilyFlagged && (
            <Badge
              style={{ background: TOKENS.warnBg, border: `1px solid ${TOKENS.warnEdge}`, color: TOKENS.warnText }}
              title="This rate is far from what other drivers report for this station"
            >
              Unusual rate
            </Badge>
          )}
          {heavilyFlagged && (
            <Badge style={{ background: TOKENS.red, color: "#fff", letterSpacing: 0.5, textTransform: "uppercase" }}>
              Flagged by community
            </Badge>
          )}
        </div>
        <div style={{ fontSize: 13, color: TOKENS.muted, marginTop: 3, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span>
            {r.city} · {r.dayType} · {timeAgo(r.createdAt)}
          </span>
          <button
            type="button"
            onClick={() => onFlag && onFlag(r.id)}
            disabled={flagged}
            title={flagged ? "You've already flagged this entry" : "Flag this entry as wrong or spam"}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              fontSize: 11.5,
              color: flagged ? TOKENS.muted : TOKENS.red,
              cursor: flagged ? "default" : "pointer",
              textDecoration: flagged ? "none" : "underline",
            }}
          >
            {flagged ? "Flagged" : "⚑ Flag"}
            {flagCount > 0 ? ` (${flagCount})` : ""}
          </button>
        </div>
      </div>

      <div
        style={{
          padding: "12px 16px",
          borderLeft: `1.5px dashed ${TOKENS.panelEdge}`,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          justifyContent: "center",
          minWidth: 92,
        }}
      >
        <div style={{ fontFamily: FONTS.mono, fontWeight: 600, fontSize: 18 }}>{formatCents(r.payCents)}</div>
        <div style={{ fontSize: 11.5, color: TOKENS.muted, fontFamily: FONTS.mono }}>
          {formatMinutes(r.minutes)} · {formatHourly(r.hourlyCents)}
        </div>
      </div>
    </div>
  );
}
