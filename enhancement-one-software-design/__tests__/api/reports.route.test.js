/** @jest-environment node */

import { POST } from "../../app/api/reports/route";
import { MAX_BATCHES_PER_HOUR, RATE_LIMITS } from "../../lib/constants";
import { resetRateLimits } from "../../lib/rateLimit";
import { getServerSupabase } from "../../lib/supabaseServer";

jest.mock("../../lib/supabaseServer");

const validReport = { warehouse: "dsx8", city: "San Antonio, TX", blockLength: 3.5, pay: 72, dayType: "Weekday PM", surge: false, blockType: "Other" };

function makeRequest(body, ip = "203.0.113.7") {
  return new Request("http://localhost/api/reports", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

/** Fake Supabase client whose insert() resolves with the queued results in order. */
function mockInsert(...results) {
  const insert = jest.fn();
  results.forEach((r) => insert.mockResolvedValueOnce(r));
  insert.mockResolvedValue({ error: null });
  const from = jest.fn(() => ({ insert }));
  getServerSupabase.mockReturnValue({ from });
  return { from, insert };
}

beforeEach(() => {
  resetRateLimits();
  jest.clearAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  console.error.mockRestore();
});

describe("POST /api/reports", () => {
  it("inserts a valid report with a server-generated id", async () => {
    const { from, insert } = mockInsert({ error: null });

    const response = await POST(makeRequest({ report: validReport }));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.ids).toHaveLength(1);
    expect(body.ids[0]).toMatch(/^DSX8-\d{4}$/);
    expect(from).toHaveBeenCalledWith("reports");
    expect(insert).toHaveBeenCalledWith([
      { id: body.ids[0], warehouse: "DSX8", city: "San Antonio, TX", block_length: 3.5, pay: 72, day_type: "Weekday PM", surge: false, block_type: null },
    ]);
  });

  it("rejects invalid data with 400 and never touches the database", async () => {
    const { insert } = mockInsert();

    const response = await POST(makeRequest({ report: { ...validReport, pay: 5000 } }));

    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe("Pay must be under $1000.");
    expect(insert).not.toHaveBeenCalled();
  });

  it("rejects a client-supplied id or timestamp", async () => {
    const { insert } = mockInsert();

    const response = await POST(makeRequest({ report: { ...validReport, id: "HACK-0001", created_at: "2020-01-01" } }));

    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe("That submission includes fields that aren't allowed.");
    expect(insert).not.toHaveBeenCalled();
  });

  it("returns 400 for a body that is not JSON", async () => {
    mockInsert();
    const response = await POST(makeRequest("not json"));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe("Request body must be valid JSON.");
  });

  it("gives every row in a batch its own id", async () => {
    const { insert } = mockInsert({ error: null });
    const reports = Array.from({ length: 10 }, () => validReport);

    const response = await POST(makeRequest({ reports }));
    const { ids } = await response.json();

    expect(response.status).toBe(201);
    expect(new Set(ids).size).toBe(10);
    expect(insert.mock.calls[0][0]).toHaveLength(10);
  });

  it("retries with new ids when the database reports a duplicate key", async () => {
    const { insert } = mockInsert({ error: { code: "23505", message: "duplicate key" } }, { error: null });

    const response = await POST(makeRequest({ report: validReport }));

    expect(response.status).toBe(201);
    expect(insert).toHaveBeenCalledTimes(2);
  });

  it("returns 502 with a safe message when the database rejects the insert", async () => {
    mockInsert({ error: { code: "42501", message: "new row violates row-level security policy" } });

    const response = await POST(makeRequest({ report: validReport }));
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body.error).toBe("Couldn't save right now. Try again in a moment.");
    expect(body.error).not.toMatch(/row-level security/);
  });

  it("returns 500 when the server is not configured", async () => {
    getServerSupabase.mockImplementation(() => {
      throw new Error("Supabase environment variables are missing.");
    });

    const response = await POST(makeRequest({ report: validReport }));
    expect(response.status).toBe(500);
  });

  it("limits bulk batches per IP and tells the client when to retry", async () => {
    mockInsert();
    for (let i = 0; i < MAX_BATCHES_PER_HOUR; i++) {
      expect((await POST(makeRequest({ reports: [validReport] }))).status).toBe(201);
    }

    const blocked = await POST(makeRequest({ reports: [validReport] }));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);

    // A different client is not affected.
    expect((await POST(makeRequest({ reports: [validReport] }, "198.51.100.9"))).status).toBe(201);
  });

  it("limits single submissions separately from bulk batches", async () => {
    mockInsert();
    for (let i = 0; i < RATE_LIMITS.singleReport.max; i++) {
      expect((await POST(makeRequest({ report: validReport }))).status).toBe(201);
    }
    expect((await POST(makeRequest({ report: validReport }))).status).toBe(429);
    expect((await POST(makeRequest({ reports: [validReport] }))).status).toBe(201);
  });

  it("does not spend rate limit on requests that fail validation", async () => {
    mockInsert();
    for (let i = 0; i < RATE_LIMITS.singleReport.max + 5; i++) {
      expect((await POST(makeRequest({ report: { ...validReport, pay: 0 } }))).status).toBe(400);
    }
    expect((await POST(makeRequest({ report: validReport }))).status).toBe(201);
  });
});
