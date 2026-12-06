"use client";

import { useMemo } from "react";
import { computeStats } from "../../lib/stats";
import { StatCard } from "./ui";

/**
 * The three headline cards above the tabs.
 * @param {{reports: Array<object>}} props
 */
export default function StatsBar({ reports }) {
  const stats = useMemo(() => computeStats(reports), [reports]);
  return (
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: -20, marginBottom: 24 }}>
      <StatCard label="Avg $/hr" value={`$${stats.avgHourly}`} sub="across all logged blocks" />
      <StatCard label="Blocks logged" value={stats.total} sub="community submissions" />
      <StatCard label="Top warehouse" value={stats.topWarehouse} sub="by avg hourly rate" />
    </div>
  );
}
