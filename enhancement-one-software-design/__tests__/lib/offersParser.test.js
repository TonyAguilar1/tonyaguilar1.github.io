import {
  dedupeOffers,
  inferDayType,
  isLikelyDuplicate,
  mapProgramToBlockType,
  normalizeCity,
  parseOffersText,
} from "../../lib/offersParser";

describe("normalizeCity", () => {
  it("maps OCR variants to the known city names", () => {
    expect(normalizeCity("SAN ANTONIO")).toBe("San Antonio, TX");
    expect(normalizeCity("Schertz ")).toBe("Schertz, TX");
  });

  it("keeps unknown cities as typed (trimmed)", () => {
    expect(normalizeCity("  New Braunfels ")).toBe("New Braunfels");
    expect(normalizeCity(undefined)).toBe("");
  });
});

describe("mapProgramToBlockType", () => {
  it.each([
    ["Sub Same-Day", "Sub Same-Day"],
    ["Amazon Fresh", "Amazon Fresh"],
    ["Whole Foods (Alamo Heights)", "Whole Foods Market"],
    ["AMZL Logistics", "Prime Now / Logistics"],
    ["Amazon.com", "Amazon.com (Standard)"],
    ["Something new", "Other"],
  ])("maps %s to %s", (program, expected) => {
    expect(mapProgramToBlockType(program)).toBe(expected);
  });
});

describe("inferDayType", () => {
  it("returns Weekend for Saturday and Sunday regardless of time", () => {
    expect(inferDayType("Saturday", "9:00 AM")).toBe("Weekend");
    expect(inferDayType("Sunday", "")).toBe("Weekend");
  });

  it("splits weekdays at noon, including the 12 o'clock edge cases", () => {
    expect(inferDayType("Monday", "9:30 AM")).toBe("Weekday AM");
    expect(inferDayType("Monday", "3:30 PM")).toBe("Weekday PM");
    expect(inferDayType("Monday", "12:00 PM")).toBe("Weekday PM");
    expect(inferDayType("Monday", "12:15 AM")).toBe("Weekday AM");
  });

  it("cleans up common OCR noise around AM/PM", () => {
    expect(inferDayType("Tuesday", "3:30 p.m.")).toBe("Weekday PM");
    expect(inferDayType("Tuesday", "3:30 P M")).toBe("Weekday PM");
  });

  it("returns null instead of guessing when AM/PM is unreadable", () => {
    expect(inferDayType("Tuesday", "3:30")).toBeNull();
    expect(inferDayType("Tuesday", "")).toBeNull();
  });
});

describe("parseOffersText", () => {
  const SCREENSHOT = [
    "Offers",
    "Monday, 11/16",
    "San Antonio (DSX8) - Amazon.com",
    "3:30 PM - 7:00 PM",
    "3 hr 30 min    $72.00",
    "San Antonio (VTX7) - Sub Same-Day",
    "8:00 AM - 11:00 AM",
    "3 hr",
    "$54",
    "Saturday, 11/21",
    "Schertz (DSX9) - Amazon.com",
    "10:15 AM - 2:15 PM",
    "4 hr  $88.50",
  ].join("\n");

  it("extracts every offer card with its fields", () => {
    const offers = parseOffersText(SCREENSHOT);
    expect(offers).toHaveLength(3);
    expect(offers[0]).toMatchObject({
      city: "San Antonio, TX",
      warehouse: "DSX8",
      blockType: "Amazon.com (Standard)",
      day: "Monday",
      blockLength: 3.5,
      pay: 72,
      dayType: "Weekday PM",
      dayTypeUncertain: false,
      surge: false,
    });
    expect(offers[1]).toMatchObject({ warehouse: "VTX7", blockType: "Sub Same-Day", blockLength: 3, pay: 54, dayType: "Weekday AM" });
    expect(offers[2]).toMatchObject({ city: "Schertz, TX", warehouse: "DSX9", day: "Saturday", dayType: "Weekend", pay: 88.5 });
  });

  it("skips a card that is missing its pay instead of borrowing the next card's", () => {
    const text = ["San Antonio (DSX8) - Amazon.com", "3:30 PM - 7:00 PM", "3 hr 30 min", "San Antonio (VTX7) - Sub Same-Day", "8:00 AM - 11:00 AM", "3 hr $54"].join("\n");
    const offers = parseOffersText(text);
    expect(offers).toHaveLength(1);
    expect(offers[0].warehouse).toBe("VTX7");
  });

  it("drops a card whose time range cannot be read", () => {
    const text = ["Tuesday, 11/17", "San Antonio (DSX8) - Amazon.com", "3:30 P - 7:00 PM", "3 hr $60"].join("\n");
    expect(parseOffersText(text)).toHaveLength(0);
  });

  it("returns an empty list for empty or unrelated text", () => {
    expect(parseOffersText("")).toEqual([]);
    expect(parseOffersText(undefined)).toEqual([]);
    expect(parseOffersText("Battery 82%\nNo offers available")).toEqual([]);
  });
});

describe("duplicate helpers", () => {
  const offer = { warehouse: "DSX8", city: "San Antonio, TX", startTime: "3:30 PM", endTime: "7:00 PM", pay: 72, blockLength: 3.5 };

  it("collapses the same offer appearing twice in one batch", () => {
    const other = { ...offer, warehouse: "VTX7" };
    expect(dedupeOffers([offer, { ...offer }, other])).toEqual([offer, other]);
  });

  it("matches recent reports even when the database returns numbers as strings", () => {
    const existing = [{ warehouse: "DSX8", city: "San Antonio, TX", pay: "72.00", block_length: "3.50" }];
    expect(isLikelyDuplicate(offer, existing)).toBe(true);
    expect(isLikelyDuplicate({ ...offer, pay: 73 }, existing)).toBe(false);
    expect(isLikelyDuplicate(offer, null)).toBe(false);
  });
});
