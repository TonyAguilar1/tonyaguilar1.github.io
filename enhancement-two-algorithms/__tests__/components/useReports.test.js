import { act, renderHook, waitFor } from "@testing-library/react";
import { useReports } from "../../app/hooks/useReports";
import { ApiError, postJson } from "../../lib/api";
import { supabase } from "../../lib/supabaseClient";

jest.mock("../../lib/supabaseClient", () => ({ supabase: { from: jest.fn() } }));
jest.mock("../../lib/api", () => ({
  ...jest.requireActual("../../lib/api"),
  postJson: jest.fn(),
}));

const reportRow = {
  id: "DSX8-1111",
  warehouse: "DSX8",
  city: "San Antonio, TX",
  block_length: "4",
  pay: "80",
  day_type: "Weekday AM",
  surge: false,
  block_type: null,
  created_at: "2026-11-10T12:00:00Z",
};

/** Makes supabase.from(table) resolve with the given result per table. */
function mockTables(results) {
  supabase.from.mockImplementation((table) => {
    const result = results[table];
    const query = {
      select: () => query,
      order: () => query,
      limit: () => (result instanceof Error ? Promise.reject(result) : Promise.resolve(result)),
    };
    return query;
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
});

describe("useReports", () => {
  it("loads reports and flag counts", async () => {
    mockTables({
      reports: { data: [reportRow], error: null },
      report_flags: { data: [{ report_id: "DSX8-1111" }, { report_id: "DSX8-1111" }], error: null },
    });

    const { result } = renderHook(() => useReports());
    expect(result.current.loading).toBe(true);

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.reports).toHaveLength(1);
    expect(result.current.reports[0]).toMatchObject({ id: "DSX8-1111", minutes: 240, payCents: 8000, hourlyCents: 2000 });
    expect(result.current.flagCounts).toEqual({ "DSX8-1111": 2 });
  });

  it("reports an error and stops loading when Supabase returns an error", async () => {
    mockTables({ reports: { data: null, error: { message: "relation does not exist" } }, report_flags: { data: [], error: null } });

    const { result } = renderHook(() => useReports());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toMatch(/Couldn't load community data/);
    expect(result.current.reports).toEqual([]);
  });

  it("stops loading even when the request itself throws", async () => {
    mockTables({ reports: new TypeError("Failed to fetch"), report_flags: { data: [], error: null } });

    const { result } = renderHook(() => useReports());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toMatch(/Couldn't load community data/);
  });

  it("still shows reports when only the flags query fails", async () => {
    mockTables({ reports: { data: [reportRow], error: null }, report_flags: { data: null, error: { message: "missing table" } } });

    const { result } = renderHook(() => useReports());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.reports).toHaveLength(1);
    expect(result.current.flagCounts).toEqual({});
  });

  it("records a flag, remembers it in this browser, and ignores repeats", async () => {
    mockTables({ reports: { data: [reportRow], error: null }, report_flags: { data: [], error: null } });
    postJson.mockResolvedValue({ ok: true });

    const { result } = renderHook(() => useReports());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(() => result.current.flagReport("DSX8-1111"));
    expect(postJson).toHaveBeenCalledWith("/api/flags", { reportId: "DSX8-1111" });
    expect(result.current.flaggedIds).toEqual(["DSX8-1111"]);
    expect(result.current.flagCounts).toEqual({ "DSX8-1111": 1 });
    expect(JSON.parse(localStorage.getItem("flexRatesFlaggedIds"))).toEqual(["DSX8-1111"]);

    await act(() => result.current.flagReport("DSX8-1111"));
    expect(postJson).toHaveBeenCalledTimes(1);
  });

  it("surfaces a failed flag instead of pretending it worked", async () => {
    mockTables({ reports: { data: [reportRow], error: null }, report_flags: { data: [], error: null } });
    postJson.mockRejectedValue(new ApiError("Couldn't record your flag. Try again in a moment.", 502));

    const { result } = renderHook(() => useReports());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(() => result.current.flagReport("DSX8-1111"));
    expect(result.current.flagError).toBe("Couldn't record your flag. Try again in a moment.");
    expect(result.current.flaggedIds).toEqual([]);
    expect(result.current.flagCounts).toEqual({});
  });
});
