import {
  answerSchema,
  firstIssueMessage,
  flagSchema,
  questionSchema,
  reportRequestSchema,
  reportSchema,
  toReportRow,
} from "../../lib/validation";
import { MAX_BATCH_ROWS } from "../../lib/constants";

const validReport = {
  warehouse: "dsx8",
  city: " San Antonio, TX ",
  blockLength: 3.5,
  pay: 72,
  dayType: "Weekday PM",
  surge: false,
  blockType: "Amazon.com (Standard)",
};

const messageFor = (schema, input) => firstIssueMessage(schema.safeParse(input).error);

describe("reportSchema", () => {
  it("accepts a valid report and normalizes text fields", () => {
    const parsed = reportSchema.parse(validReport);
    expect(parsed.warehouse).toBe("DSX8");
    expect(parsed.city).toBe("San Antonio, TX");
  });

  it("coerces numeric strings, which is what HTML inputs produce", () => {
    const parsed = reportSchema.parse({ ...validReport, blockLength: "4", pay: "85.50" });
    expect(parsed.blockLength).toBe(4);
    expect(parsed.pay).toBe(85.5);
  });

  it("stores 'Other', empty, and missing block types as null", () => {
    expect(reportSchema.parse({ ...validReport, blockType: "Other" }).blockType).toBeNull();
    expect(reportSchema.parse({ ...validReport, blockType: "" }).blockType).toBeNull();
    const { blockType, ...withoutType } = validReport;
    expect(reportSchema.parse(withoutType).blockType).toBeNull();
  });

  it.each([
    [{ pay: 0 }, "Pay must be greater than zero."],
    [{ pay: -10 }, "Pay must be greater than zero."],
    [{ pay: 1000 }, "Pay must be under $1000."],
    [{ pay: "abc" }, "Pay must be a number."],
    [{ blockLength: 0 }, "Block length must be greater than zero."],
    [{ blockLength: 12.5 }, "Block length must be 12 hours or less."],
    [{ warehouse: "   " }, "Warehouse is required."],
    [{ warehouse: "X".repeat(31) }, "Warehouse must be 30 characters or fewer."],
    [{ city: "" }, "City is required."],
    [{ dayType: "Midnight" }, "Pick a valid day/time type."],
  ])("rejects %j", (override, message) => {
    expect(messageFor(reportSchema, { ...validReport, ...override })).toBe(message);
  });

  it("rejects fields the client is not allowed to set, such as created_at", () => {
    const result = reportSchema.safeParse({ ...validReport, created_at: "2020-01-01T00:00:00Z" });
    expect(result.success).toBe(false);
  });

  it("rejects a block type that is not on the list", () => {
    expect(reportSchema.safeParse({ ...validReport, blockType: "<script>" }).success).toBe(false);
  });
});

describe("reportRequestSchema", () => {
  it("accepts a single report or a batch", () => {
    expect(reportRequestSchema.safeParse({ report: validReport }).success).toBe(true);
    expect(reportRequestSchema.safeParse({ reports: [validReport, validReport] }).success).toBe(true);
  });

  it("rejects an empty batch and a batch over the cap", () => {
    expect(reportRequestSchema.safeParse({ reports: [] }).success).toBe(false);
    const tooMany = Array.from({ length: MAX_BATCH_ROWS + 1 }, () => validReport);
    expect(reportRequestSchema.safeParse({ reports: tooMany }).success).toBe(false);
  });

  it("rejects a body with neither shape", () => {
    expect(reportRequestSchema.safeParse({}).success).toBe(false);
    expect(reportRequestSchema.safeParse({ rows: [validReport] }).success).toBe(false);
  });
});

describe("toReportRow", () => {
  it("produces exactly the columns the reports table expects", () => {
    const row = toReportRow(reportSchema.parse(validReport), "DSX8-1234");
    expect(row).toEqual({
      id: "DSX8-1234",
      warehouse: "DSX8",
      city: "San Antonio, TX",
      block_length: 3.5,
      pay: 72,
      day_type: "Weekday PM",
      surge: false,
      block_type: "Amazon.com (Standard)",
    });
  });
});

describe("flag, question, and answer schemas", () => {
  it("accepts a normal report id and rejects ids with unexpected characters", () => {
    expect(flagSchema.safeParse({ reportId: "DSX8-1234" }).success).toBe(true);
    expect(flagSchema.safeParse({ reportId: "DSX8-1234; drop table" }).success).toBe(false);
    expect(flagSchema.safeParse({ reportId: "" }).success).toBe(false);
  });

  it("enforces the question title and body limits", () => {
    expect(questionSchema.safeParse({ title: "Best time for blocks?", body: "Mornings or nights?", city: null }).success).toBe(true);
    expect(messageFor(questionSchema, { title: "Hi", body: "x" })).toBe("Title must be at least 3 characters.");
    expect(questionSchema.safeParse({ title: "Valid title", body: "x".repeat(2001) }).success).toBe(false);
  });

  it("turns a blank city into null", () => {
    expect(questionSchema.parse({ title: "Valid title", body: "Body", city: "  " }).city).toBeNull();
  });

  it("requires an answer body and a question id", () => {
    expect(answerSchema.safeParse({ questionId: "Q-12345", body: "Try 3am drops." }).success).toBe(true);
    expect(messageFor(answerSchema, { questionId: "Q-12345", body: "   " })).toBe("Answer is required.");
    expect(answerSchema.safeParse({ body: "No id" }).success).toBe(false);
  });
});
