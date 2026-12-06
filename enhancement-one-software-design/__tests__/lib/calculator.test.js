import { calculateProfit } from "../../lib/calculator";

describe("calculateProfit", () => {
  it("returns null until pay and block length are both positive", () => {
    expect(calculateProfit({ pay: "", blockLength: "" })).toBeNull();
    expect(calculateProfit({ pay: "85", blockLength: "" })).toBeNull();
    expect(calculateProfit({ pay: "85", blockLength: "0" })).toBeNull();
    expect(calculateProfit({ pay: "-5", blockLength: "4" })).toBeNull();
  });

  it("computes gross and net figures from the form strings", () => {
    const result = calculateProfit({ pay: "90", blockLength: "3", miles: "48", mpg: "24", gasPrice: "3.00" }, 0.7);
    expect(result.grossPerHour).toBeCloseTo(30);
    expect(result.gasCost).toBeCloseTo(6); // 48 miles / 24 mpg * $3.00
    expect(result.netProfit).toBeCloseTo(84);
    expect(result.netPerHour).toBeCloseTo(28);
    expect(result.mileageDeduction).toBeCloseTo(33.6);
  });

  it("treats gas cost as 0 when miles are not provided", () => {
    const result = calculateProfit({ pay: "90", blockLength: "3", miles: "", mpg: "24", gasPrice: "3.00" });
    expect(result.gasCost).toBe(0);
    expect(result.mileageDeduction).toBe(0);
    expect(result.netProfit).toBe(90);
  });

  it("does not divide by zero when mpg is 0", () => {
    const result = calculateProfit({ pay: "90", blockLength: "3", miles: "48", mpg: "0", gasPrice: "3.00" });
    expect(result.gasCost).toBe(0);
    expect(Number.isFinite(result.netPerHour)).toBe(true);
  });
});
