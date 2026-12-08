import type { Invoice } from "@/modules/extraction";

const UNSAFE_CHARACTERS = /[^A-Za-z0-9_-]+/g;

/**
 * Name of the generated PDF: issuer RFC plus series and folio, or the fiscal
 * folio when the CFDI has neither. Only characters safe on any file system.
 */
export function documentFileName(invoice: Invoice): string {
  const number = [invoice.series, invoice.folio].filter(Boolean).join("-") || invoice.uuid;
  return `${invoice.issuer.rfc}_${number}`.replace(UNSAFE_CHARACTERS, "-") + ".pdf";
}
