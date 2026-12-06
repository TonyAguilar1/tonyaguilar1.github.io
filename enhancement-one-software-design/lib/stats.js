/**
 * Pure functions for the pay statistics, filtering, and sorting shown on the
 * Browse tab and the map. Keeping them out of the React components makes them
 * easy to unit test.
 */

/**
 * Hourly rate for a block. Returns 0 instead of Infinity/NaN when the block
 * length is missing or not positive, so one bad row cannot poison an average.
 * @param {number} pay
 * @param {number} blockLength Hours
 * @returns {number}
 */
export function hourlyRate(pay, blockLength) {
  const p = Number(pay);
  const h = Number(blockLength);
  if (!Number.isFinite(p) || !Number.isFinite(h) || h <= 0) return 0;
  return p / h;
}

/**
 * Average hourly rate across reports, or null when there are none.
 * @param {Array<{pay: number, blockLength: number}>} reports
 * @returns {number|null}
 */
export function averageHourly(reports) {
  if (!reports || reports.length === 0) return null;
  const total = reports.reduce((sum, r) => sum + hourlyRate(r.pay, r.blockLength), 0);
  return total / reports.length;
}

/**
 * Headline stats for the three cards at the top of the tool.
 * @param {Array<object>} reports
 * @returns {{avgHourly: string|number, total: number, topWarehouse: string}}
 */
export function computeStats(reports) {
  if (!reports || reports.length === 0) return { avgHourly: 0, total: 0, topWarehouse: "—" };

  const byWarehouse = {};
  reports.forEach((r) => {
    const entry = byWarehouse[r.warehouse] || { sum: 0, n: 0 };
    entry.sum += hourlyRate(r.pay, r.blockLength);
    entry.n += 1;
    byWarehouse[r.warehouse] = entry;
  });

  let top = "—";
  let topAvg = -Infinity;
  Object.entries(byWarehouse).forEach(([warehouse, v]) => {
    const avg = v.sum / v.n;
    if (avg > topAvg) {
      topAvg = avg;
      top = warehouse;
    }
  });

  return { avgHourly: averageHourly(reports).toFixed(0), total: reports.length, topWarehouse: top };
}

/**
 * Applies the Browse tab's city filter, warehouse search, and sort order.
 * Never mutates the input array.
 * @param {Array<object>} reports
 * @param {{cityFilter?: string, warehouseFilter?: string, sortBy?: "recent"|"highest"|"lowest"}} options
 * @returns {Array<object>}
 */
export function filterAndSortReports(reports, { cityFilter = "", warehouseFilter = "", sortBy = "recent" } = {}) {
  const needle = warehouseFilter.toLowerCase();
  const list = reports.filter(
    (r) => (!cityFilter || r.city === cityFilter) && (!needle || r.warehouse.toLowerCase().includes(needle))
  );

  const rate = (r) => hourlyRate(r.pay, r.blockLength);
  if (sortBy === "recent") list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  if (sortBy === "highest") list.sort((a, b) => rate(b) - rate(a));
  if (sortBy === "lowest") list.sort((a, b) => rate(a) - rate(b));
  return list;
}

/**
 * Counts flags per report id.
 * @param {Array<{report_id: string}>} flagRows
 * @returns {Record<string, number>}
 */
export function countFlags(flagRows) {
  const counts = {};
  (flagRows || []).forEach((f) => {
    counts[f.report_id] = (counts[f.report_id] || 0) + 1;
  });
  return counts;
}
