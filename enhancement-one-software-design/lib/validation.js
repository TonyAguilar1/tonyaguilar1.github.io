/**
 * Request validation shared by the API routes.
 *
 * Before the refactor the only checks ran in the browser, which anyone can
 * bypass. These Zod schemas run on the server and mirror the limits in the
 * database policies, so bad input is rejected with a specific message before
 * it reaches Supabase.
 */

import { z } from "zod";
import { BLOCK_TYPES, DAY_TYPES, LIMITS, MAX_BATCH_ROWS, OTHER_OPTION } from "./constants";

const trimmed = (max, label) =>
  z
    .string({ required_error: `${label} is required.`, invalid_type_error: `${label} must be text.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be ${max} characters or fewer.`);

const positiveNumber = (label) =>
  z.coerce
    .number({ invalid_type_error: `${label} must be a number.` })
    .finite(`${label} must be a number.`)
    .positive(`${label} must be greater than zero.`);

/** One pay report as submitted by the manual form or the bulk importer. */
export const reportSchema = z
  .object({
    warehouse: trimmed(LIMITS.warehouseMaxLength, "Warehouse").transform((v) => v.toUpperCase()),
    city: trimmed(LIMITS.cityMaxLength, "City"),
    blockLength: positiveNumber("Block length").max(
      LIMITS.blockLengthMaxHours,
      `Block length must be ${LIMITS.blockLengthMaxHours} hours or less.`
    ),
    pay: positiveNumber("Pay").lt(LIMITS.payMaxExclusive, `Pay must be under $${LIMITS.payMaxExclusive}.`),
    dayType: z.enum(DAY_TYPES, { errorMap: () => ({ message: "Pick a valid day/time type." }) }),
    surge: z.boolean().optional().default(false),
    blockType: z
      .union([z.enum(BLOCK_TYPES), z.literal(""), z.null()])
      .optional()
      .transform((v) => (v && v !== OTHER_OPTION ? v : null)),
  })
  .strict();

/** A bulk import: 1 to MAX_BATCH_ROWS reports. */
export const reportBatchSchema = z
  .array(reportSchema)
  .min(1, "Select at least one block to submit.")
  .max(MAX_BATCH_ROWS, `A single batch is limited to ${MAX_BATCH_ROWS} blocks.`);

/** Body of POST /api/reports: either { report } or { reports: [...] }. */
export const reportRequestSchema = z.union([
  z.object({ report: reportSchema }).strict(),
  z.object({ reports: reportBatchSchema }).strict(),
]);

export const flagSchema = z
  .object({
    reportId: z
      .string()
      .trim()
      .min(1, "Report id is required.")
      .max(LIMITS.idMaxLength)
      .regex(/^[A-Za-z0-9-]+$/, "Report id is not valid."),
  })
  .strict();

export const questionSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(LIMITS.questionTitleMinLength, `Title must be at least ${LIMITS.questionTitleMinLength} characters.`)
      .max(LIMITS.questionTitleMaxLength, `Title must be ${LIMITS.questionTitleMaxLength} characters or fewer.`),
    body: trimmed(LIMITS.qaBodyMaxLength, "Details"),
    city: z
      .union([z.string().trim().max(LIMITS.cityMaxLength), z.null()])
      .optional()
      .transform((v) => v || null),
  })
  .strict();

export const answerSchema = z
  .object({
    questionId: z
      .string()
      .trim()
      .min(1, "Question id is required.")
      .max(LIMITS.idMaxLength)
      .regex(/^[A-Za-z0-9-]+$/, "Question id is not valid."),
    body: trimmed(LIMITS.qaBodyMaxLength, "Answer"),
  })
  .strict();

/**
 * Turns a validated report into the snake_case row the `reports` table stores.
 * Only the listed fields are copied, so a client cannot smuggle in extra
 * columns such as `created_at`.
 * @param {z.infer<typeof reportSchema>} report
 * @param {string} id
 */
export function toReportRow(report, id) {
  return {
    id,
    warehouse: report.warehouse,
    city: report.city,
    block_length: report.blockLength,
    pay: report.pay,
    day_type: report.dayType,
    surge: report.surge,
    block_type: report.blockType,
  };
}

/**
 * First human-readable message from a Zod error.
 * @param {z.ZodError} error
 * @returns {string}
 */
export function firstIssueMessage(error) {
  const issue = error?.issues?.[0];
  if (!issue) return "That submission isn't valid.";
  // Zod's default wording for unknown fields names internal keys; keep the
  // message generic instead.
  if (issue.code === "unrecognized_keys") return "That submission includes fields that aren't allowed.";
  if (issue.code === "invalid_union") return "That submission isn't valid.";
  return issue.message;
}
