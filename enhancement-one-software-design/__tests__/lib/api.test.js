import { ApiError, postJson } from "../../lib/api";

const jsonResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

afterEach(() => {
  delete global.fetch;
});

describe("postJson", () => {
  it("sends JSON and returns the parsed body on success", async () => {
    global.fetch = jest.fn().mockResolvedValue(jsonResponse(201, { ids: ["DSX8-1234"] }));

    await expect(postJson("/api/reports", { report: { pay: 72 } })).resolves.toEqual({ ids: ["DSX8-1234"] });
    expect(global.fetch).toHaveBeenCalledWith("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ report: { pay: 72 } }),
    });
  });

  it("throws an ApiError carrying the server's message and status", async () => {
    global.fetch = jest.fn().mockResolvedValue(jsonResponse(400, { error: "Pay must be under $1000." }));

    await expect(postJson("/api/reports", {})).rejects.toMatchObject({
      name: "ApiError",
      message: "Pay must be under $1000.",
      status: 400,
    });
  });

  it("uses a generic message when the error body is not JSON", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => {
        throw new SyntaxError("Unexpected token <");
      },
    });

    await expect(postJson("/api/reports", {})).rejects.toThrow("Something went wrong. Try again in a moment.");
  });

  it("turns a network failure into a friendly ApiError with status 0", async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError("Failed to fetch"));

    const error = await postJson("/api/reports", {}).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.message).toMatch(/Couldn't reach the server/);
  });
});
