import { z } from "zod";
import { isIsoDate } from "@/shared/lib/dates";
import { parseAmountToCents } from "@/shared/lib/money";
import { LAYOUT_NAMES } from "../domain/catalog";
import { normalizeEstimateNumber } from "../domain/estimate-number";
import { COMPLETABLE_FIELDS } from "../domain/missing-data";

/**
 * Shapes of the JSON the module receives from outside (the catalog file and
 * an estimate request). Amounts come as decimal strings ("1250.50") and dates
 * as "YYYY-MM-DD"; both are checked and converted here.
 */
const text = z.string().trim().min(1);

/** A number, or text such as "ED-07": what agencies write as the estimate number. */
const estimateNumber = z.union([z.number(), z.string()]).transform((value, context) => {
  const number = normalizeEstimateNumber(String(value));
  if (number === null) {
    context.addIssue({ code: "custom", message: "Debe ser un número de estimación como 7 o ED-07" });
    return z.NEVER;
  }
  return number;
});

const isoDate = z.string().refine(isIsoDate, { message: "Debe ser una fecha AAAA-MM-DD válida" });

const amount = z.string().transform((value, context) => {
  const cents = parseAmountToCents(value);
  if (cents === null) {
    context.addIssue({ code: "custom", message: "Debe ser un importe como 1250.50" });
    return z.NEVER;
  }
  return cents;
});

const clabe = z.string().regex(/^\d{18}$/, { message: "La CLABE tiene 18 dígitos" });

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, { message: "Debe ser un color #rrggbb" });

const dateRange = z
  .object({ from: isoDate, to: isoDate })
  .refine(({ from, to }) => from <= to, { message: "La fecha inicial es posterior a la final" });

const signatureBlock = z.object({
  heading: text.nullable().default(null),
  name: text,
  lines: z.array(text).default([]),
});

export const catalogSchema = z.object({
  companies: z.array(
    z.object({
      rfc: text,
      name: text,
      legalName: text,
      address: text.nullable().default(null),
      bankAccount: z
        .object({
          bank: text,
          account: text.nullable().default(null),
          clabe,
          branch: text.nullable().default(null),
          plaza: text.nullable().default(null),
        })
        .nullable()
        .default(null),
      legalRepresentative: z.object({ name: text, title: text }).nullable().default(null),
      design: z.object({
        layout: z.enum(LAYOUT_NAMES),
        primaryColor: color,
        accentColors: z.array(color).default([]),
        /** Relative to the catalog folder. */
        logo: text.nullable().default(null),
      }),
    }),
  ),
  agencies: z.array(
    z.object({
      id: text,
      label: text.nullable().default(null),
      rfc: text,
      recipientName: text,
      payerName: text,
      address: text.nullable().default(null),
      contractorHeading: text.nullable().default(null),
      signatures: z.array(signatureBlock).default([]),
      sanctionLabel: text.nullable().default(null),
      budgetKeyColumns: z.array(text).default([]),
    }),
  ),
  contracts: z.array(
    z.object({
      id: text,
      number: text.nullable().default(null),
      companyRfc: text,
      agencyId: text,
      /** Empty when the agency does not print it. */
      worksDescription: z.string().trim().default(""),
      /** Null when the agency does not print it. */
      period: dateRange.nullable().default(null),
      contractedAmount: amount.nullable().default(null),
      signatures: z.array(signatureBlock).nullable().default(null),
    }),
  ),
});

export type CatalogFile = z.output<typeof catalogSchema>;

const supplements = z
  .partialRecord(z.enum(COMPLETABLE_FIELDS), z.string().trim())
  .superRefine((values, context) => {
    const value = values["issuer.clabe"];
    if (value && !clabe.safeParse(value).success) {
      context.addIssue({ code: "custom", path: ["issuer.clabe"], message: "La CLABE tiene 18 dígitos" });
    }
  });

/** Blank text is "not given yet" while a request is being filled in. */
const optionalText = z
  .string()
  .trim()
  .nullable()
  .default(null)
  .transform((value) => (value === "" ? null : value));

const unlistedContract = z.object({
  number: text,
  agencyId: text,
  worksDescription: text,
  period: dateRange,
  contractedAmount: amount.nullable().default(null),
});

const estimateDetails = z.object({
  estimate: z
    .object({ number: estimateNumber, period: dateRange.nullable().default(null) })
    .nullable()
    .default(null),
  billedFront: text.nullable().default(null),
  sanctionAmount: amount.default(0),
  /** Rows of cells; a single row may also come as a plain list of cells. */
  budgetKey: z
    .union([z.array(z.array(z.string().trim())), z.array(z.string().trim())])
    .transform((rows) => (rows.every((row) => Array.isArray(row)) ? (rows as string[][]) : [rows as string[]]))
    .default([]),
  supplements: supplements.default({}),
});

/** A request names a catalog contract or describes one outside it: exactly one of both. */
export const estimateRequestSchema = estimateDetails
  .extend({
    contractId: text.nullable().default(null),
    unlistedContract: unlistedContract.nullable().default(null),
  })
  .refine((request) => (request.contractId === null) !== (request.unlistedContract === null), {
    message: "Indica el contrato del catálogo (contractId) o describe el que no está (unlistedContract), uno de los dos",
  });

/** Same as a request, but the contract may not be chosen yet, nor fully described. */
export const estimateDraftSchema = estimateDetails.extend({
  contractId: text.nullable().default(null),
  unlistedContract: z
    .object({
      number: optionalText,
      agencyId: optionalText,
      worksDescription: optionalText,
      period: dateRange.nullable().default(null),
      contractedAmount: amount.nullable().default(null),
    })
    .nullable()
    .default(null),
});

/** Turns schema errors into readable lines, e.g. "estimate.period.from: Debe ser...". */
export function describeIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.join(".");
    return path ? `${path}: ${issue.message}` : issue.message;
  });
}
