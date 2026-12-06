"use client";

import { useMemo, useState } from "react";
import { filterAndSortReports } from "../../lib/stats";
import { inputStyle } from "../../lib/theme";
import TicketRow from "./TicketRow";
import { ErrorBanner, MutedNote } from "./ui";

const filterStyle = { ...inputStyle, width: "auto" };

/**
 * Browse tab: filter controls plus the list of reports.
 * Owns only its own filter state; the data comes in through props.
 *
 * @param {{reports: Array<object>, loading: boolean, flagCounts: Record<string, number>,
 *   flaggedIds: string[], flagError?: string|null, outlierIds?: Set<string>,
 *   onFlag: (id: string) => void}} props
 */
export default function BrowseRates({ reports, loading, flagCounts, flaggedIds, flagError, outlierIds, onFlag }) {
  const [cityFilter, setCityFilter] = useState("");
  const [warehouseFilter, setWarehouseFilter] = useState("");
  const [sortBy, setSortBy] = useState("recent");

  const cities = useMemo(() => [...new Set(reports.map((r) => r.city))].sort(), [reports]);
  // A Set gives O(1) "already flagged?" checks per row instead of an O(F)
  // array scan, so rendering the list is O(N) rather than O(N x F).
  const flaggedSet = useMemo(() => new Set(flaggedIds), [flaggedIds]);
  const filtered = useMemo(
    () => filterAndSortReports(reports, { cityFilter, warehouseFilter, sortBy }),
    [reports, cityFilter, warehouseFilter, sortBy]
  );

  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <select
          aria-label="Filter by city"
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          style={{ ...filterStyle, flex: "1 1 160px" }}
        >
          <option value="">All cities</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          aria-label="Filter by warehouse code"
          placeholder="Filter warehouse code..."
          value={warehouseFilter}
          onChange={(e) => setWarehouseFilter(e.target.value)}
          style={{ ...filterStyle, flex: "1 1 160px" }}
        />
        <select
          aria-label="Sort order"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          style={{ ...filterStyle, flex: "1 1 140px" }}
        >
          <option value="recent">Most recent</option>
          <option value="highest">Highest $/hr</option>
          <option value="lowest">Lowest $/hr</option>
        </select>
      </div>

      <ErrorBanner message={flagError} style={{ marginBottom: 12 }} />

      {loading ? (
        <MutedNote>Loading community data…</MutedNote>
      ) : filtered.length === 0 ? (
        <MutedNote>No blocks logged for this filter yet. Be the first — switch to "Log a block."</MutedNote>
      ) : (
        filtered.map((r) => (
          <TicketRow
            key={r.id}
            r={r}
            flagCount={flagCounts[r.id] || 0}
            flagged={flaggedSet.has(r.id)}
            outlier={Boolean(outlierIds && outlierIds.has(r.id))}
            onFlag={onFlag}
          />
        ))
      )}
    </div>
  );
}
