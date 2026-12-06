/**
 * Shared design tokens and base styles.
 *
 * Before the refactor every view file (page.js, BulkImportView.js, QAView.js,
 * WikiView.js, MapView.js) declared its own copy of this palette. Keeping one
 * copy here means a color change happens in one place.
 */

export const TOKENS = {
  ink: "#1C2024",
  paper: "#ECEAE3",
  panel: "#F8F7F2",
  panelEdge: "#D8D5CB",
  yellow: "#F5B700",
  blue: "#2C4A7C",
  green: "#3D8361",
  red: "#C1443A",
  muted: "#6B6F73",
  // Tints that were previously hard-coded hex strings in several files.
  errorBg: "#FDECEA",
  warnBg: "#FFF7E0",
  warnEdge: "#E8C766",
  warnText: "#8A6800",
  warnAccent: "#B98900",
  headerMuted: "#C7C9CC",
  headerEdge: "#4A4D51",
};

export const FONTS = {
  display: "'Oswald', sans-serif",
  mono: "'IBM Plex Mono', monospace",
  body: "'IBM Plex Sans', sans-serif",
};

/** Standard text input / select style used by the forms. */
export const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  fontSize: 15,
  border: `1.5px solid ${TOKENS.panelEdge}`,
  borderRadius: 5,
  background: "#fff",
  color: TOKENS.ink,
  outline: "none",
};

/** Denser variant used inside the bulk-import review table. */
export const compactInputStyle = {
  ...inputStyle,
  padding: "8px 10px",
  fontSize: 13.5,
};
