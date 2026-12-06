"use client";

import { FONTS, TOKENS } from "../../lib/theme";

/** Top-level sections of the site, in display order. */
export const VIEWS = [
  { key: "tool", label: "Pay Data & Map" },
  { key: "wiki", label: "Wiki" },
  { key: "qa", label: "Ask the Community" },
];

/**
 * Site header with the title and the section switcher.
 * @param {{view: string, onViewChange: (key: string) => void}} props
 */
export default function Header({ view, onViewChange }) {
  return (
    <div style={{ background: TOKENS.ink, color: TOKENS.paper, padding: "28px 20px 22px" }}>
      <div style={{ maxWidth: 760, margin: "0 auto" }}>
        <div
          style={{
            display: "inline-block",
            background: TOKENS.yellow,
            color: TOKENS.ink,
            fontFamily: FONTS.mono,
            fontSize: 11,
            fontWeight: 600,
            padding: "2px 8px",
            borderRadius: 3,
            letterSpacing: 0.5,
            marginBottom: 12,
          }}
        >
          COMMUNITY DATA · NOT AFFILIATED WITH AMAZON
        </div>
        <h1
          style={{
            fontFamily: FONTS.display,
            fontWeight: 700,
            fontSize: "clamp(28px, 5vw, 42px)",
            lineHeight: 1.05,
            margin: 0,
            letterSpacing: 0.2,
          }}
        >
          Know what the block
          <br />
          actually pays.
        </h1>
        <p style={{ fontSize: 15, color: TOKENS.headerMuted, marginTop: 10, maxWidth: 520, lineHeight: 1.5 }}>
          Real pay rates by warehouse, logged by drivers. Log a block in 10 seconds, see what everyone else is getting paid.
        </p>

        <div style={{ display: "flex", gap: 8, marginTop: 20, flexWrap: "wrap" }}>
          {VIEWS.map((v) => {
            const active = view === v.key;
            return (
              <button
                key={v.key}
                type="button"
                onClick={() => onViewChange(v.key)}
                aria-pressed={active}
                style={{
                  fontFamily: FONTS.display,
                  fontWeight: 600,
                  fontSize: 13,
                  letterSpacing: 0.4,
                  textTransform: "uppercase",
                  padding: "8px 16px",
                  borderRadius: 20,
                  border: active ? "none" : `1.5px solid ${TOKENS.headerEdge}`,
                  background: active ? TOKENS.yellow : "transparent",
                  color: active ? TOKENS.ink : TOKENS.headerMuted,
                  cursor: "pointer",
                }}
              >
                {v.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
