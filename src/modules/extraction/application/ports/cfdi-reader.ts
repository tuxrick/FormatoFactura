import type { Invoice } from "../../domain/invoice";

/** Why a document could not be read as an invoice. */
export type UnreadableReason =
  /** It is not well-formed XML. */
  | "malformed-xml"
  /** It is XML, but not a CFDI. */
  | "not-cfdi"
  /** It is a CFDI of a version other than 4.0. */
  | "unsupported-version"
  /** It is a CFDI that is neither an invoice nor a credit note (payment, payroll…). */
  | "unsupported-kind"
  /** It has not been certified by the tax authority. */
  | "not-stamped"
  /** A required field is missing or is not valid. */
  | "incomplete";

export type ReadCfdiResult =
  | { ok: true; invoice: Invoice }
  | { ok: false; reason: UnreadableReason };

/** Port: turns the XML of a CFDI into an Invoice. */
export interface CfdiReader {
  read(xml: string): ReadCfdiResult;
}
