import {
  generateAnswerId,
  generateFlagId,
  generateQuestionId,
  generateReportId,
  randomDigits,
  warehousePrefix,
} from "../../lib/ids";

describe("randomDigits", () => {
  it("returns the smallest n-digit number when random() is 0", () => {
    expect(randomDigits(4, () => 0)).toBe(1000);
  });

  it("never exceeds n digits even when random() is almost 1", () => {
    expect(randomDigits(4, () => 0.999999)).toBe(9999);
    expect(randomDigits(6, () => 0.999999)).toBe(999999);
  });
});

describe("warehousePrefix", () => {
  it("uppercases and keeps at most four characters", () => {
    expect(warehousePrefix("dsx8")).toBe("DSX8");
    expect(warehousePrefix("warehouse")).toBe("WARE");
  });

  it("drops characters that are not letters or digits", () => {
    expect(warehousePrefix("d-s x8!")).toBe("DSX8");
  });

  it("falls back to BLK for empty or missing input", () => {
    expect(warehousePrefix("")).toBe("BLK");
    expect(warehousePrefix(undefined)).toBe("BLK");
    expect(warehousePrefix("---")).toBe("BLK");
  });
});

describe("ID formats", () => {
  it("builds report IDs as PREFIX-4digits", () => {
    expect(generateReportId("vtx7", () => 0.5)).toBe("VTX7-5500");
    expect(generateReportId("VTX7")).toMatch(/^VTX7-\d{4}$/);
  });

  it("builds flag, question, and answer IDs with their own prefixes", () => {
    expect(generateFlagId()).toMatch(/^FLAG-\d{6}$/);
    expect(generateQuestionId()).toMatch(/^Q-\d{5}$/);
    expect(generateAnswerId()).toMatch(/^A-\d{5}$/);
  });
});
