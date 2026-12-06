"use client";

/**
 * Home page.
 *
 * This file used to be a single ~600-line component that fetched data, held
 * every piece of form state, did the math, and rendered all three tabs. It now
 * only decides which section is visible and wires the pieces together:
 *
 *   useReports()      data loading, error state, flagging   (app/hooks)
 *   buildPayIndex()   one O(N) pass that groups reports by station; the
 *                     stats bar, map, and list all read from this index
 *   Header            title and section switcher            (app/components)
 *   StatsBar          headline numbers
 *   BrowseRates       filters and the report list
 *   LogBlockForm      manual entry
 *   BulkImportView    screenshot import
 *   ProfitCalculator  standalone calculator
 *   MapView / WikiView / QAView
 */

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { CITY_CENTERS, CITY_WAREHOUSES } from "../lib/constants";
import { buildPayIndex } from "../lib/stats";
import { TOKENS } from "../lib/theme";
import BrowseRates from "./components/BrowseRates";
import Header from "./components/Header";
import LogBlockForm from "./components/LogBlockForm";
import ProfitCalculator from "./components/ProfitCalculator";
import StatsBar from "./components/StatsBar";
import { ErrorBanner, MutedNote, TabButton, ToggleButton } from "./components/ui";
import { useReports } from "./hooks/useReports";

// Loaded on demand and only in the browser: Leaflet needs `window`, and the
// wiki, Q&A, and OCR importer are not needed for the first paint.
const MapView = dynamic(() => import("./components/MapView"), {
  ssr: false,
  loading: () => <MutedNote>Loading map…</MutedNote>,
});
const WikiView = dynamic(() => import("./components/WikiView"), { ssr: false });
const QAView = dynamic(() => import("./components/QAView"), { ssr: false });
const BulkImportView = dynamic(() => import("./components/BulkImportView"), { ssr: false });

const sectionStyle = { maxWidth: 1120, margin: "0 auto", padding: "32px 20px" };

export default function Home() {
  const { reports, loading, error, flagCounts, flaggedIds, flagError, reload, flagReport } = useReports();
  const [view, setView] = useState("tool"); // "tool" | "wiki" | "qa"
  const [tab, setTab] = useState("browse"); // "browse" | "log" | "calculator"
  const [logMode, setLogMode] = useState("manual"); // "manual" | "bulk"

  // Built once per data change and shared, instead of each component
  // re-grouping the reports on its own.
  const payIndex = useMemo(() => buildPayIndex(reports, flagCounts), [reports, flagCounts]);

  return (
    <div style={{ background: TOKENS.paper, color: TOKENS.ink, minHeight: "100vh", paddingBottom: 40 }}>
      <Header view={view} onViewChange={setView} />

      {view === "wiki" && (
        <div style={sectionStyle}>
          <WikiView />
        </div>
      )}

      {view === "qa" && (
        <div style={sectionStyle}>
          <QAView />
        </div>
      )}

      {view === "tool" && (
        <div style={{ maxWidth: 1120, margin: "0 auto", padding: "0 20px" }}>
          <StatsBar index={payIndex} totalReports={reports.length} />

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

              <ErrorBanner message={error} style={{ marginBottom: 16 }} />

              {tab === "browse" && (
                <BrowseRates
                  reports={reports}
                  loading={loading}
                  flagCounts={flagCounts}
                  flaggedIds={flaggedIds}
                  flagError={flagError}
                  outlierIds={payIndex.outlierIds}
                  onFlag={flagReport}
                />
              )}

              {tab === "log" && (
                <div>
                  <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                    <ToggleButton active={logMode === "manual"} onClick={() => setLogMode("manual")}>
                      Manual entry
                    </ToggleButton>
                    <ToggleButton active={logMode === "bulk"} onClick={() => setLogMode("bulk")}>
                      Import from screenshots
                    </ToggleButton>
                  </div>

                  {logMode === "manual" && <LogBlockForm onLogged={reload} />}
                  {logMode === "bulk" && (
                    <BulkImportView
                      onImported={() => {
                        reload();
                        setTab("browse");
                      }}
                    />
                  )}
                </div>
              )}

              {tab === "calculator" && <ProfitCalculator />}
            </div>

            {(tab === "browse" || tab === "log") && (
              <div style={{ flex: "1 1 380px", minWidth: 300 }}>
                <MapView index={payIndex} cityWarehouses={CITY_WAREHOUSES} cityCenters={CITY_CENTERS} />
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
