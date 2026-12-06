"use client";

import { MIN_REPORTS_TO_RANK } from "../../lib/constants";
import { formatHourly } from "../../lib/money";
import { plural } from "../../lib/format";
import { computeStats } from "../../lib/stats";
import { StatCard } from "./ui";

/**
 * The three headline cards above the tabs. Reads from the shared pay index
 * built in page.js, so it does no grouping or math of its own.
 * @param {{index: ReturnType<typeof import("../../lib/stats").buildPayIndex>, totalReports: number}} props
 */
export default function StatsBar({ index, totalReports }) {
  const stats = computeStats(index, totalReports);
  const excluded = index.excludedFlaggedCount;
  return (
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: -20, marginBottom: 24 }}>
      <StatCard
        label="Median $/hr"
        value={stats.medianHourlyCents === null ? "—" : formatHourly(stats.medianHourlyCents).replace("/hr", "")}
        sub={excluded > 0 ? `${excluded} flagged ${plural(excluded, "block")} left out` : "across all logged blocks"}
      />
      <StatCard label="Blocks logged" value={stats.total} sub="community submissions" />
      <StatCard
        label="Top warehouse"
        value={stats.topWarehouse}
        sub={index.top ? `by median $/hr, ${MIN_REPORTS_TO_RANK}+ blocks` : `needs ${MIN_REPORTS_TO_RANK}+ blocks at one station`}
      />
    </div>
  );
}
