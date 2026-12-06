import { fromDb, plural, seededRandom, seedFromString, timeAgo } from "../../lib/format";

const HOUR = 60 * 60 * 1000;
const NOW = Date.parse("2026-11-14T12:00:00Z");

describe("timeAgo", () => {
  it("says 'just now' for anything under an hour", () => {
    expect(timeAgo(new Date(NOW - 59 * 60 * 1000).toISOString(), NOW)).toBe("just now");
  });

  it("uses hours under a day and days after that", () => {
    expect(timeAgo(new Date(NOW - 5 * HOUR).toISOString(), NOW)).toBe("5h ago");
    expect(timeAgo(new Date(NOW - 23 * HOUR).toISOString(), NOW)).toBe("23h ago");
    expect(timeAgo(new Date(NOW - 50 * HOUR).toISOString(), NOW)).toBe("2d ago");
  });
});

describe("fromDb", () => {
  it("converts a database row to the UI shape with numeric fields", () => {
    const row = {
      id: "DSX8-1234",
      warehouse: "DSX8",
      city: "San Antonio, TX",
      block_length: "3.5",
      pay: "72.00",
      day_type: "Weekend",
      surge: true,
      block_type: null,
      created_at: "2026-11-01T00:00:00Z",
    };
    expect(fromDb(row)).toEqual({
      id: "DSX8-1234",
      warehouse: "DSX8",
      city: "San Antonio, TX",
      blockLength: 3.5,
      pay: 72,
      dayType: "Weekend",
      surge: true,
      blockType: null,
      createdAt: "2026-11-01T00:00:00Z",
    });
  });
});

describe("plural", () => {
  it("only leaves the word singular for a count of one", () => {
    expect(plural(1, "block")).toBe("block");
    expect(plural(0, "block")).toBe("blocks");
    expect(plural(2, "block")).toBe("blocks");
  });
});

describe("seeded helpers", () => {
  it("derives the same seed for the same string", () => {
    expect(seedFromString("AB")).toBe(65 + 66);
    expect(seedFromString("AB", 1)).toBe(65 + 66 + 1);
  });

  it("produces a repeatable sequence in [0, 1)", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    first.forEach((n) => {
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
    });
  });
});
