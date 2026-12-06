import { checkRateLimit, getClientIp, resetRateLimits } from "../../lib/rateLimit";

const RULE = { max: 2, windowMs: 60_000 };
const T0 = 1_000_000;

beforeEach(() => resetRateLimits());

describe("checkRateLimit", () => {
  it("allows requests up to the limit and reports what is left", () => {
    expect(checkRateLimit("k", RULE, T0)).toMatchObject({ allowed: true, remaining: 1 });
    expect(checkRateLimit("k", RULE, T0 + 1)).toMatchObject({ allowed: true, remaining: 0 });
  });

  it("blocks the next request and says how long to wait", () => {
    checkRateLimit("k", RULE, T0);
    checkRateLimit("k", RULE, T0 + 10_000);
    const blocked = checkRateLimit("k", RULE, T0 + 20_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(40); // oldest hit expires at T0 + 60s
  });

  it("allows requests again once old hits leave the window", () => {
    checkRateLimit("k", RULE, T0);
    checkRateLimit("k", RULE, T0 + 10_000);
    expect(checkRateLimit("k", RULE, T0 + 60_001).allowed).toBe(true);
  });

  it("does not count blocked requests against the window", () => {
    checkRateLimit("k", RULE, T0);
    checkRateLimit("k", RULE, T0);
    for (let i = 0; i < 5; i++) checkRateLimit("k", RULE, T0 + 1000);
    expect(checkRateLimit("k", RULE, T0 + 60_001).allowed).toBe(true);
  });

  it("tracks each key separately", () => {
    checkRateLimit("a", RULE, T0);
    checkRateLimit("a", RULE, T0);
    expect(checkRateLimit("a", RULE, T0).allowed).toBe(false);
    expect(checkRateLimit("b", RULE, T0).allowed).toBe(true);
  });
});

describe("getClientIp", () => {
  const requestWith = (headers) => ({ headers: { get: (name) => headers[name] ?? null } });

  it("uses the first address in x-forwarded-for", () => {
    expect(getClientIp(requestWith({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
  });

  it("falls back to x-real-ip and then to 'unknown'", () => {
    expect(getClientIp(requestWith({ "x-real-ip": "198.51.100.4" }))).toBe("198.51.100.4");
    expect(getClientIp(requestWith({}))).toBe("unknown");
  });
});
