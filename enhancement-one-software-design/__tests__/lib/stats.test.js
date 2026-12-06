import { averageHourly, computeStats, countFlags, filterAndSortReports, hourlyRate } from "../../lib/stats";

const report = (overrides) => ({
  id: "X-1000",
  warehouse: "DSX8",
  city: "San Antonio, TX",
  blockLength: 4,
  pay: 80,
  createdAt: "2026-11-10T00:00:00Z",
  ...overrides,
});

describe("hourlyRate", () => {
  it("divides pay by block length", () => {
    expect(hourlyRate(90, 3)).toBe(30);
  });

  it("returns 0 instead of Infinity or NaN for unusable block lengths", () => {
    expect(hourlyRate(90, 0)).toBe(0);
    expect(hourlyRate(90, -2)).toBe(0);
    expect(hourlyRate(90, undefined)).toBe(0);
    expect(hourlyRate("abc", 3)).toBe(0);
  });
});

describe("averageHourly", () => {
  it("is null when there are no reports", () => {
    expect(averageHourly([])).toBeNull();
  });

  it("averages the per-report hourly rates", () => {
    expect(averageHourly([report({ pay: 80, blockLength: 4 }), report({ pay: 90, blockLength: 3 })])).toBe(25);
  });
});

describe("computeStats", () => {
  it("returns placeholders for an empty list", () => {
    expect(computeStats([])).toEqual({ avgHourly: 0, total: 0, topWarehouse: "—" });
  });

  it("finds the warehouse with the highest average hourly rate", () => {
    const stats = computeStats([
      report({ warehouse: "DSX8", pay: 80, blockLength: 4 }), // 20/hr
      report({ warehouse: "VTX7", pay: 90, blockLength: 3 }), // 30/hr
      report({ warehouse: "VTX7", pay: 50, blockLength: 2 }), // 25/hr
    ]);
    expect(stats.total).toBe(3);
    expect(stats.topWarehouse).toBe("VTX7");
    expect(stats.avgHourly).toBe("25");
  });

  it("is not broken by a row with a zero block length", () => {
    const stats = computeStats([report({ pay: 80, blockLength: 4 }), report({ pay: 50, blockLength: 0 })]);
    expect(stats.avgHourly).toBe("10");
  });
});

describe("filterAndSortReports", () => {
  const reports = [
    report({ id: "A", warehouse: "DSX8", city: "San Antonio, TX", pay: 80, blockLength: 4, createdAt: "2026-11-10T00:00:00Z" }),
    report({ id: "B", warehouse: "VTX7", city: "San Antonio, TX", pay: 90, blockLength: 3, createdAt: "2026-11-12T00:00:00Z" }),
    report({ id: "C", warehouse: "DSX9", city: "Schertz, TX", pay: 54, blockLength: 3, createdAt: "2026-11-11T00:00:00Z" }),
  ];
  const ids = (list) => list.map((r) => r.id);

  it("sorts by most recent by default", () => {
    expect(ids(filterAndSortReports(reports))).toEqual(["B", "C", "A"]);
  });

  it("sorts by hourly rate in both directions", () => {
    expect(ids(filterAndSortReports(reports, { sortBy: "highest" }))).toEqual(["B", "A", "C"]);
    expect(ids(filterAndSortReports(reports, { sortBy: "lowest" }))).toEqual(["C", "A", "B"]);
  });

  it("filters by city and by a case-insensitive warehouse search", () => {
    expect(ids(filterAndSortReports(reports, { cityFilter: "Schertz, TX" }))).toEqual(["C"]);
    expect(ids(filterAndSortReports(reports, { warehouseFilter: "dsx" }))).toEqual(["C", "A"]);
  });

  it("does not mutate the original array", () => {
    const before = ids(reports);
    filterAndSortReports(reports, { sortBy: "highest" });
    expect(ids(reports)).toEqual(before);
  });
});

describe("countFlags", () => {
  it("counts flags per report and tolerates missing data", () => {
    expect(countFlags([{ report_id: "A" }, { report_id: "A" }, { report_id: "B" }])).toEqual({ A: 2, B: 1 });
    expect(countFlags(null)).toEqual({});
  });
});
