/** @jest-environment node */

import { POST as postAnswer } from "../../app/api/answers/route";
import { POST as postFlag } from "../../app/api/flags/route";
import { POST as postQuestion } from "../../app/api/questions/route";
import { RATE_LIMITS } from "../../lib/constants";
import { resetRateLimits } from "../../lib/rateLimit";
import { getServerSupabase } from "../../lib/supabaseServer";

jest.mock("../../lib/supabaseServer");

function makeRequest(path, body, ip = "203.0.113.7") {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

function mockInsert(result = { error: null }) {
  const insert = jest.fn().mockResolvedValue(result);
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

describe("POST /api/flags", () => {
  it("records a flag with a server-generated id", async () => {
    const { from, insert } = mockInsert();

    const response = await postFlag(makeRequest("/api/flags", { reportId: "DSX8-1234" }));

    expect(response.status).toBe(201);
    expect(from).toHaveBeenCalledWith("report_flags");
    expect(insert).toHaveBeenCalledWith({ id: expect.stringMatching(/^FLAG-\d{6}$/), report_id: "DSX8-1234" });
  });

  it("rejects a malformed report id", async () => {
    const { insert } = mockInsert();
    const response = await postFlag(makeRequest("/api/flags", { reportId: "x'); --" }));
    expect(response.status).toBe(400);
    expect(insert).not.toHaveBeenCalled();
  });

  it("returns 404 when the report does not exist", async () => {
    mockInsert({ error: { code: "23503", message: "foreign key violation" } });
    const response = await postFlag(makeRequest("/api/flags", { reportId: "GONE-0000" }));
    expect(response.status).toBe(404);
  });

  it("stops one client from flagging without limit", async () => {
    mockInsert();
    for (let i = 0; i < RATE_LIMITS.flag.max; i++) {
      expect((await postFlag(makeRequest("/api/flags", { reportId: `DSX8-${1000 + i}` }))).status).toBe(201);
    }
    expect((await postFlag(makeRequest("/api/flags", { reportId: "DSX8-9999" }))).status).toBe(429);
  });
});

describe("POST /api/questions", () => {
  it("creates a question and returns its id", async () => {
    const { insert } = mockInsert();

    const response = await postQuestion(
      makeRequest("/api/questions", { title: "  Best time to check for blocks?  ", body: "Mornings or nights?", city: "" })
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.id).toMatch(/^Q-\d{5}$/);
    expect(insert).toHaveBeenCalledWith({ id: body.id, title: "Best time to check for blocks?", body: "Mornings or nights?", city: null });
  });

  it("rejects a title that is too short", async () => {
    mockInsert();
    const response = await postQuestion(makeRequest("/api/questions", { title: "Hi", body: "Details" }));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe("Title must be at least 3 characters.");
  });
});

describe("POST /api/answers", () => {
  it("creates an answer linked to its question", async () => {
    const { from, insert } = mockInsert();

    const response = await postAnswer(makeRequest("/api/answers", { questionId: "Q-12345", body: "Try the 3am drops." }));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(from).toHaveBeenCalledWith("qa_answers");
    expect(insert).toHaveBeenCalledWith({ id: body.id, question_id: "Q-12345", body: "Try the 3am drops." });
  });

  it("rejects an empty answer", async () => {
    const { insert } = mockInsert();
    const response = await postAnswer(makeRequest("/api/answers", { questionId: "Q-12345", body: "   " }));
    expect(response.status).toBe(400);
    expect(insert).not.toHaveBeenCalled();
  });

  it("returns 502 with a safe message on a database error", async () => {
    mockInsert({ error: { code: "XX000", message: "internal detail" } });
    const response = await postAnswer(makeRequest("/api/answers", { questionId: "Q-12345", body: "Answer" }));
    expect(response.status).toBe(502);
    expect((await response.json()).error).toBe("Couldn't post your answer. Try again in a moment.");
  });
});
