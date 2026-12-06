"use client";

import { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import { supabase } from "../lib/supabaseClient";

const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => (
    <div style={{ padding: "40px 0", textAlign: "center", color: "#6B6F73", fontSize: 14 }}>Loading map…</div>
  ),
});

const WikiView = dynamic(() => import("./WikiView"), { ssr: false });
const QAView = dynamic(() => import("./QAView"), { ssr: false });
const BulkImportView = dynamic(() => import("./BulkImportView"), { ssr: false });

const TOKENS = {
  ink: "#1C2024",
  paper: "#ECEAE3",
  panel: "#F8F7F2",
  panelEdge: "#D8D5CB",
  yellow: "#F5B700",
  blue: "#2C4A7C",
  green: "#3D8361",
  red: "#C1443A",
  muted: "#6B6F73",
};

// Curated known stations per city. "Other" is always appended in the UI as a
// fallback for stations we haven't added yet.
//
// lat/lng below are best-effort estimates based on the street/area of each
// address, not precise geocoding — treat map pin placement as approximate.
// The "Open in Google Maps" link in each popup uses the exact address string
// instead, so it's always accurate regardless of pin placement. Adjust lat/lng
// here anytime you confirm a more exact position.
const CITY_WAREHOUSES = {
  "San Antonio, TX": [
    {
      code: "VTX7",
      program: "Sub Same-Day",
      address: "2218 Corner Ridge, Suite 148, San Antonio, TX 78219",
      lat: 29.427,
      lng: -98.418,
    },
    {
      code: "DSX8",
      program: "Amazon.com",
      address: "11602 Tech Com Dr, San Antonio, TX 78233",
      lat: 29.51,
      lng: -98.335,
    },
    { code: "UTX8", program: "Amazon Fresh", address: null, lat: null, lng: null },
    { code: "QTX3", program: "Amazon.com", address: null, lat: null, lng: null },
    {
      code: "C067",
      program: "Whole Foods (Alamo Heights)",
      address: "255 E Basse Rd, Ste 130, San Antonio, TX 78209",
      lat: 29.4772,
      lng: -98.4739,
    },
  ],
  "Von Ormy, TX": [
    {
      code: "DSX5",
      program: "Amazon.com",
      address: "11503 Interstate 35 Access Rd, Von Ormy, TX 78073",
      lat: 29.245,
      lng: -98.56,
    },
  ],
  "Schertz, TX": [
    {
      code: "DSX9",
      program: "Amazon.com",
      address: "1150 Schwab Rd, Schertz, TX 78132",
      lat: 29.62,
      lng: -98.15,
    },
  ],
};

const CITY_CENTERS = {
  "San Antonio, TX": [29.4241, -98.4936],
  "Von Ormy, TX": [29.2138, -98.5975],
  "Schertz, TX": [29.5522, -98.2925],
};

const CITY_OPTIONS = [...Object.keys(CITY_WAREHOUSES), "Other"];

const BLOCK_TYPES = [
  "Amazon.com (Standard)",
  "Sub Same-Day",
  "Amazon Fresh",
  "Whole Foods Market",
  "Prime Now / Logistics",
  "Other",
];

function genId(warehouse) {
  const n = Math.floor(1000 + Math.random() * 9000);
  return `${warehouse.toUpperCase().slice(0, 4)}-${n}`;
}

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const hrs = Math.floor(diff / (1000 * 60 * 60));
  if (hrs < 1) return "just now";
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

// Maps a Supabase row (snake_case) to the shape the UI uses (camelCase).
function fromDb(row) {
  return {
    id: row.id,
    warehouse: row.warehouse,
    city: row.city,
    blockLength: Number(row.block_length),
    pay: Number(row.pay),
    dayType: row.day_type,
    surge: row.surge,
    blockType: row.block_type || null,
    createdAt: row.created_at,
  };
}

function BarcodeStrip({ seed = 1 }) {
  const bars = useMemo(() => {
    let s = seed;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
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

function TicketRow({ r, flagCount = 0, flagged, onFlag }) {
  const seed = r.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const perHour = (r.pay / r.blockLength).toFixed(0);
  const heavilyFlagged = flagCount >= 3;
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "34px 1fr auto",
        background: heavilyFlagged ? "#FDECEA" : TOKENS.panel,
        border: `1px solid ${heavilyFlagged ? TOKENS.red : TOKENS.panelEdge}`,
        borderRadius: 6,
        overflow: "hidden",
        marginBottom: 10,
        opacity: heavilyFlagged ? 0.75 : 1,
      }}
    >
      <div style={{ background: "#fff", borderRight: `1.5px dashed ${TOKENS.panelEdge}` }}>
        <BarcodeStrip seed={seed} />
      </div>
      <div style={{ padding: "12px 14px", minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontFamily: "'Oswald', sans-serif", fontWeight: 600, fontSize: 15, letterSpacing: 0.3 }}>
            {r.warehouse}
          </span>
          <span style={{ fontSize: 12.5, color: TOKENS.muted, fontFamily: "'IBM Plex Mono', monospace" }}>{r.id}</span>
          {r.surge && (
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                background: TOKENS.yellow,
                color: TOKENS.ink,
                padding: "1px 6px",
                borderRadius: 3,
                letterSpacing: 0.5,
                textTransform: "uppercase",
              }}
            >
              Surge
            </span>
          )}
          {r.blockType && (
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 600,
                background: "#fff",
                border: `1px solid ${TOKENS.panelEdge}`,
                color: TOKENS.blue,
                padding: "1px 6px",
                borderRadius: 3,
              }}
            >
              {r.blockType}
            </span>
          )}
          {heavilyFlagged && (
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                background: TOKENS.red,
                color: "#fff",
                padding: "1px 6px",
                borderRadius: 3,
                letterSpacing: 0.5,
                textTransform: "uppercase",
              }}
            >
              Flagged by community
            </span>
          )}
        </div>
        <div style={{ fontSize: 13, color: TOKENS.muted, marginTop: 3, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span>
            {r.city} · {r.dayType} · {timeAgo(r.createdAt)}
          </span>
          <button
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
        <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, fontSize: 18 }}>${r.pay}</div>
        <div style={{ fontSize: 11.5, color: TOKENS.muted, fontFamily: "'IBM Plex Mono', monospace" }}>
          {r.blockLength}hr · ${perHour}/hr
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub }) {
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
      <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 24, fontWeight: 600, marginTop: 4 }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: TOKENS.muted, marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

function TabButton({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      style={{
        fontFamily: "'Oswald', sans-serif",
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

function Field({ label, children }) {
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

const inputStyle = {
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

function Row({ label, value, highlight, sub }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
      <div>
        <span style={{ fontSize: 13.5, color: TOKENS.muted }}>{label}</span>
        {sub && <div style={{ fontSize: 11, color: TOKENS.muted }}>{sub}</div>}
      </div>
      <span
        style={{
          fontFamily: "'IBM Plex Mono', monospace",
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

export default function Home() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [view, setView] = useState("tool"); // 'tool' | 'wiki' | 'qa'
  const [tab, setTab] = useState("browse");
  const [logMode, setLogMode] = useState("manual"); // 'manual' | 'bulk'

  const [cityFilter, setCityFilter] = useState("");
  const [warehouseFilter, setWarehouseFilter] = useState("");
  const [sortBy, setSortBy] = useState("recent");

  const [form, setForm] = useState({
    citySelect: "San Antonio, TX",
    customCity: "",
    warehouseSelect: "",
    customWarehouse: "",
    blockType: "",
    blockLength: "",
    pay: "",
    dayType: "Weekday AM",
    surge: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState(null);

  const [calc, setCalc] = useState({ pay: "", blockLength: "", miles: "", mpg: "24", gasPrice: "3.10" });
  const [flagCounts, setFlagCounts] = useState({});
  const [flaggedIds, setFlaggedIds] = useState(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem("flexRatesFlaggedIds") || "[]");
    } catch {
      return [];
    }
  });

  async function loadReports() {
    setLoading(true);
    const [{ data, error: fetchError }, { data: flagData }] = await Promise.all([
      supabase.from("reports").select("*").order("created_at", { ascending: false }).limit(500),
      supabase.from("report_flags").select("report_id").limit(2000),
    ]);

    if (fetchError) {
      setError("Couldn't load community data. Check your Supabase setup (see README).");
    } else {
      setReports((data || []).map(fromDb));
      setError(null);
    }

    const counts = {};
    (flagData || []).forEach((f) => {
      counts[f.report_id] = (counts[f.report_id] || 0) + 1;
    });
    setFlagCounts(counts);

    setLoading(false);
  }

  async function handleFlag(reportId) {
    if (flaggedIds.includes(reportId)) return;
    const flagId = `FLAG-${Math.floor(100000 + Math.random() * 900000)}`;
    const { error: flagError } = await supabase.from("report_flags").insert({ id: flagId, report_id: reportId });
    if (!flagError) {
      const updated = [...flaggedIds, reportId];
      setFlaggedIds(updated);
      try {
        localStorage.setItem("flexRatesFlaggedIds", JSON.stringify(updated));
      } catch {
        // localStorage unavailable — flag still recorded server-side either way.
      }
      setFlagCounts((prev) => ({ ...prev, [reportId]: (prev[reportId] || 0) + 1 }));
    }
  }

  useEffect(() => {
    loadReports();
  }, []);

  const cities = useMemo(() => [...new Set(reports.map((r) => r.city))].sort(), [reports]);

  const filtered = useMemo(() => {
    let list = reports.filter(
      (r) =>
        (!cityFilter || r.city === cityFilter) &&
        (!warehouseFilter || r.warehouse.toLowerCase().includes(warehouseFilter.toLowerCase()))
    );
    if (sortBy === "recent") list = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (sortBy === "highest") list = [...list].sort((a, b) => b.pay / b.blockLength - a.pay / a.blockLength);
    if (sortBy === "lowest") list = [...list].sort((a, b) => a.pay / a.blockLength - b.pay / b.blockLength);
    return list;
  }, [reports, cityFilter, warehouseFilter, sortBy]);

  const stats = useMemo(() => {
    if (reports.length === 0) return { avgHourly: 0, total: 0, topWarehouse: "—" };
    const avgHourly = reports.reduce((sum, r) => sum + r.pay / r.blockLength, 0) / reports.length;
    const byWarehouse = {};
    reports.forEach((r) => {
      byWarehouse[r.warehouse] = byWarehouse[r.warehouse] || { sum: 0, n: 0 };
      byWarehouse[r.warehouse].sum += r.pay / r.blockLength;
      byWarehouse[r.warehouse].n += 1;
    });
    let top = "—";
    let topAvg = -Infinity;
    Object.entries(byWarehouse).forEach(([w, v]) => {
      const avg = v.sum / v.n;
      if (avg > topAvg) {
        topAvg = avg;
        top = w;
      }
    });
    return { avgHourly: avgHourly.toFixed(0), total: reports.length, topWarehouse: top };
  }, [reports]);

  const availableWarehouses = form.citySelect !== "Other" ? CITY_WAREHOUSES[form.citySelect] || [] : [];

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitMsg(null);

    const city = form.citySelect === "Other" ? form.customCity.trim() : form.citySelect;
    const warehouse =
      form.warehouseSelect === "Other" || form.citySelect === "Other"
        ? form.customWarehouse.trim().toUpperCase()
        : form.warehouseSelect;
    const blockType = form.blockType === "Other" ? "" : form.blockType;
    const blockLength = parseFloat(form.blockLength);
    const pay = parseFloat(form.pay);

    if (!warehouse || !city || !blockLength || !pay) {
      setSubmitMsg({ type: "error", text: "Fill in warehouse, city, block length, and pay to submit." });
      return;
    }

    setSubmitting(true);
    const newRow = {
      id: genId(warehouse),
      warehouse,
      city,
      block_length: blockLength,
      pay,
      day_type: form.dayType,
      surge: form.surge,
      block_type: blockType || null,
    };

    const { error: insertError } = await supabase.from("reports").insert(newRow);

    if (insertError) {
      setSubmitMsg({ type: "error", text: "Couldn't save your block right now. Try again in a moment." });
    } else {
      setForm({
        ...form,
        warehouseSelect: "",
        customWarehouse: "",
        blockType: "",
        blockLength: "",
        pay: "",
        dayType: "Weekday AM",
        surge: false,
      });
      setSubmitMsg({ type: "success", text: `Logged as ${newRow.id}. Thanks for keeping the data honest.` });
      loadReports();
    }
    setSubmitting(false);
  }

  const calcResult = useMemo(() => {
    const pay = parseFloat(calc.pay);
    const blockLength = parseFloat(calc.blockLength);
    const miles = parseFloat(calc.miles);
    const mpg = parseFloat(calc.mpg);
    const gasPrice = parseFloat(calc.gasPrice);
    if (!pay || !blockLength) return null;
    const gasCost = miles && mpg && gasPrice ? (miles / mpg) * gasPrice : 0;
    const mileageDeduction = miles ? miles * 0.7 : 0;
    const netProfit = pay - gasCost;
    const netPerHour = netProfit / blockLength;
    const grossPerHour = pay / blockLength;
    return { gasCost, netProfit, netPerHour, grossPerHour, mileageDeduction };
  }, [calc]);

  return (
    <div style={{ background: TOKENS.paper, color: TOKENS.ink, minHeight: "100vh", paddingBottom: 40 }}>
      <div style={{ background: TOKENS.ink, color: TOKENS.paper, padding: "28px 20px 22px" }}>
        <div style={{ maxWidth: 760, margin: "0 auto" }}>
          <div
            style={{
              display: "inline-block",
              background: TOKENS.yellow,
              color: TOKENS.ink,
              fontFamily: "'IBM Plex Mono', monospace",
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
              fontFamily: "'Oswald', sans-serif",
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
          <p style={{ fontSize: 15, color: "#C7C9CC", marginTop: 10, maxWidth: 520, lineHeight: 1.5 }}>
            Real pay rates by warehouse, logged by drivers. Log a block in 10 seconds, see what everyone else is getting paid.
          </p>

          <div style={{ display: "flex", gap: 8, marginTop: 20, flexWrap: "wrap" }}>
            {[
              { key: "tool", label: "Pay Data & Map" },
              { key: "wiki", label: "Wiki" },
              { key: "qa", label: "Ask the Community" },
            ].map((v) => (
              <button
                key={v.key}
                onClick={() => setView(v.key)}
                style={{
                  fontFamily: "'Oswald', sans-serif",
                  fontWeight: 600,
                  fontSize: 13,
                  letterSpacing: 0.4,
                  textTransform: "uppercase",
                  padding: "8px 16px",
                  borderRadius: 20,
                  border: view === v.key ? "none" : "1.5px solid #4A4D51",
                  background: view === v.key ? TOKENS.yellow : "transparent",
                  color: view === v.key ? TOKENS.ink : "#C7C9CC",
                  cursor: "pointer",
                }}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {view === "wiki" && (
        <div style={{ maxWidth: 1120, margin: "0 auto", padding: "32px 20px" }}>
          <WikiView />
        </div>
      )}

      {view === "qa" && (
        <div style={{ maxWidth: 1120, margin: "0 auto", padding: "32px 20px" }}>
          <QAView />
        </div>
      )}

      {view === "tool" && (
      <div style={{ maxWidth: 1120, margin: "0 auto", padding: "0 20px" }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: -20, marginBottom: 24 }}>
          <StatCard label="Avg $/hr" value={`$${stats.avgHourly}`} sub="across all logged blocks" />
          <StatCard label="Blocks logged" value={stats.total} sub="community submissions" />
          <StatCard label="Top warehouse" value={stats.topWarehouse} sub="by avg hourly rate" />
        </div>

        <div style={{ display: "flex", gap: 24, alignItems: "flex-start", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 420px", minWidth: 0 }}>
            <div style={{ borderBottom: `1.5px solid ${TOKENS.panelEdge}`, marginBottom: 20, display: "flex", gap: 4 }}>
              <TabButton active={tab === "browse"} onClick={() => setTab("browse")}>
                Browse rates
              </TabButton>
              <TabButton active={tab === "log"} onClick={() => setTab("log")}>
                Log a block
              </TabButton>
              <TabButton active={tab === "calculator"} onClick={() => setTab("calculator")}>
                Profit calculator
              </TabButton>
            </div>

            {error && (
              <div
                style={{
                  background: "#FDECEA",
                  border: `1px solid ${TOKENS.red}`,
                  color: TOKENS.red,
                  padding: "10px 14px",
                  borderRadius: 6,
                  fontSize: 13.5,
                  marginBottom: 16,
                }}
              >
                {error}
              </div>
            )}

            {tab === "browse" && (
              <div>
                <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
                  <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} style={{ ...inputStyle, width: "auto", flex: "1 1 160px" }}>
                    <option value="">All cities</option>
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    placeholder="Filter warehouse code..."
                    value={warehouseFilter}
                    onChange={(e) => setWarehouseFilter(e.target.value)}
                    style={{ ...inputStyle, width: "auto", flex: "1 1 160px" }}
                  />
                  <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} style={{ ...inputStyle, width: "auto", flex: "1 1 140px" }}>
                    <option value="recent">Most recent</option>
                    <option value="highest">Highest $/hr</option>
                    <option value="lowest">Lowest $/hr</option>
                  </select>
                </div>

                {loading ? (
                  <div style={{ color: TOKENS.muted, fontSize: 14, padding: "20px 0" }}>Loading community data…</div>
                ) : filtered.length === 0 ? (
                  <div style={{ color: TOKENS.muted, fontSize: 14, padding: "20px 0" }}>
                    No blocks logged for this filter yet. Be the first — switch to "Log a block."
                  </div>
                ) : (
                  filtered.map((r) => (
                    <TicketRow
                      key={r.id}
                      r={r}
                      flagCount={flagCounts[r.id] || 0}
                      flagged={flaggedIds.includes(r.id)}
                      onFlag={handleFlag}
                    />
                  ))
                )}
              </div>
            )}

        {tab === "log" && (
          <div>
            <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
              <button
                onClick={() => setLogMode("manual")}
                style={{
                  padding: "7px 14px",
                  fontFamily: "'Oswald', sans-serif",
                  fontWeight: 600,
                  fontSize: 12.5,
                  letterSpacing: 0.4,
                  textTransform: "uppercase",
                  borderRadius: 5,
                  border: logMode === "manual" ? "none" : `1.5px solid ${TOKENS.panelEdge}`,
                  background: logMode === "manual" ? TOKENS.yellow : "transparent",
                  color: TOKENS.ink,
                  cursor: "pointer",
                }}
              >
                Manual entry
              </button>
              <button
                onClick={() => setLogMode("bulk")}
                style={{
                  padding: "7px 14px",
                  fontFamily: "'Oswald', sans-serif",
                  fontWeight: 600,
                  fontSize: 12.5,
                  letterSpacing: 0.4,
                  textTransform: "uppercase",
                  borderRadius: 5,
                  border: logMode === "bulk" ? "none" : `1.5px solid ${TOKENS.panelEdge}`,
                  background: logMode === "bulk" ? TOKENS.yellow : "transparent",
                  color: TOKENS.ink,
                  cursor: "pointer",
                }}
              >
                Import from screenshots
              </button>
            </div>

            {logMode === "bulk" && (
              <BulkImportView
                onImported={() => {
                  loadReports();
                  setTab("browse");
                }}
              />
            )}

            {logMode === "manual" && (
          <form
            onSubmit={handleSubmit}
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

            {form.citySelect === "Other" && (
              <Field label="City name">
                <input
                  style={inputStyle}
                  placeholder="e.g. New Braunfels, TX"
                  value={form.customCity}
                  onChange={(e) => setForm({ ...form, customCity: e.target.value })}
                />
              </Field>
            )}

            <Field label="Warehouse / station">
              <select
                style={inputStyle}
                value={form.warehouseSelect}
                onChange={(e) => {
                  const code = e.target.value;
                  const match = availableWarehouses.find((w) => w.code === code);
                  setForm({
                    ...form,
                    warehouseSelect: code,
                    blockType: match ? match.program : form.blockType,
                  });
                }}
                disabled={form.citySelect === "Other"}
              >
                <option value="" disabled>
                  Select a station...
                </option>
                {availableWarehouses.map((w) => (
                  <option key={w.code} value={w.code}>
                    {w.code} — {w.program}
                  </option>
                ))}
                <option value="Other">Other / not listed</option>
              </select>
            </Field>

            {(form.warehouseSelect === "Other" || form.citySelect === "Other") && (
              <Field label="Warehouse / station code">
                <input
                  style={inputStyle}
                  placeholder="e.g. DBX4"
                  value={form.customWarehouse}
                  onChange={(e) => setForm({ ...form, customWarehouse: e.target.value })}
                />
              </Field>
            )}

            <Field label="Block type / program">
              <select style={inputStyle} value={form.blockType} onChange={(e) => setForm({ ...form, blockType: e.target.value })}>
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
                    step="0.5"
                    placeholder="4"
                    value={form.blockLength}
                    onChange={(e) => setForm({ ...form, blockLength: e.target.value })}
                  />
                </Field>
              </div>
              <div style={{ flex: 1 }}>
                <Field label="Block pay ($)">
                  <input style={inputStyle} type="number" step="1" placeholder="85" value={form.pay} onChange={(e) => setForm({ ...form, pay: e.target.value })} />
                </Field>
              </div>
            </div>
            <Field label="Day / time type">
              <select style={inputStyle} value={form.dayType} onChange={(e) => setForm({ ...form, dayType: e.target.value })}>
                <option>Weekday AM</option>
                <option>Weekday PM</option>
                <option>Weekend</option>
                <option>Holiday</option>
                <option>Overnight</option>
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
                fontFamily: "'Oswald', sans-serif",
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
            {submitMsg && (
              <div style={{ marginTop: 12, fontSize: 13.5, color: submitMsg.type === "error" ? TOKENS.red : TOKENS.green, fontWeight: 500 }}>
                {submitMsg.text}
              </div>
            )}
            <div style={{ fontSize: 11.5, color: TOKENS.muted, marginTop: 14, lineHeight: 1.5 }}>
              Submissions are anonymous and visible to everyone using this page. Don't include your name or account details.
            </div>
          </form>
            )}
          </div>
        )}

        {tab === "calculator" && (
          <div style={{ background: TOKENS.panel, border: `1px solid ${TOKENS.panelEdge}`, borderRadius: 8, padding: 20, maxWidth: 480 }}>
            <div style={{ display: "flex", gap: 12 }}>
              <div style={{ flex: 1 }}>
                <Field label="Block pay ($)">
                  <input style={inputStyle} type="number" placeholder="85" value={calc.pay} onChange={(e) => setCalc({ ...calc, pay: e.target.value })} />
                </Field>
              </div>
              <div style={{ flex: 1 }}>
                <Field label="Block length (hrs)">
                  <input
                    style={inputStyle}
                    type="number"
                    step="0.5"
                    placeholder="4"
                    value={calc.blockLength}
                    onChange={(e) => setCalc({ ...calc, blockLength: e.target.value })}
                  />
                </Field>
              </div>
            </div>
            <Field label="Estimated miles driven">
              <input style={inputStyle} type="number" placeholder="35" value={calc.miles} onChange={(e) => setCalc({ ...calc, miles: e.target.value })} />
            </Field>
            <div style={{ display: "flex", gap: 12 }}>
              <div style={{ flex: 1 }}>
                <Field label="Vehicle MPG">
                  <input style={inputStyle} type="number" value={calc.mpg} onChange={(e) => setCalc({ ...calc, mpg: e.target.value })} />
                </Field>
              </div>
              <div style={{ flex: 1 }}>
                <Field label="Gas price ($/gal)">
                  <input style={inputStyle} type="number" step="0.01" value={calc.gasPrice} onChange={(e) => setCalc({ ...calc, gasPrice: e.target.value })} />
                </Field>
              </div>
            </div>

            {calcResult && (
              <div style={{ marginTop: 18, borderTop: `1.5px dashed ${TOKENS.panelEdge}`, paddingTop: 16 }}>
                <Row label="Gross $/hr" value={`$${calcResult.grossPerHour.toFixed(2)}`} />
                <Row label="Est. gas cost" value={`$${calcResult.gasCost.toFixed(2)}`} />
                <Row label="Net profit" value={`$${calcResult.netProfit.toFixed(2)}`} highlight />
                <Row label="Real $/hr after gas" value={`$${calcResult.netPerHour.toFixed(2)}`} highlight />
                <Row label="Est. IRS mileage deduction" value={`$${calcResult.mileageDeduction.toFixed(2)}`} sub="at $0.70/mi, 2026 rate" />
              </div>
            )}
            <div style={{ fontSize: 11.5, color: TOKENS.muted, marginTop: 16, lineHeight: 1.5 }}>
              Estimates only — doesn't account for maintenance, insurance, or self-employment tax. Not tax advice.
            </div>
          </div>
        )}
          </div>

          {(tab === "browse" || tab === "log") && (
            <div style={{ flex: "1 1 380px", minWidth: 300 }}>
              <MapView reports={reports} cityWarehouses={CITY_WAREHOUSES} cityCenters={CITY_CENTERS} />
              <div style={{ fontSize: 11.5, color: TOKENS.muted, marginTop: 10, lineHeight: 1.5 }}>
                Some pins are approximate. Stations logged through "Other" aren't shown on the map yet.
              </div>
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
