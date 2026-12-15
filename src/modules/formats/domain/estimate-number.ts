import { cardinalInWords } from "@/shared/lib/amount-in-words";

/** Digits, optionally after a prefix the agency uses, e.g. "7", "07", "ED-07". */
const ESTIMATE_NUMBER = /^(?:([A-Z]{1,6})-?)?(\d{1,4})$/;

/**
 * An estimate number as it is written down: plain digits lose their leading
 * zeros ("07" → "7"), a prefixed one keeps its form ("ed-07" → "ED-07").
 * Null when it is not an estimate number, or when it is zero.
 */
export function normalizeEstimateNumber(raw: string): string | null {
  const value = raw.trim().toUpperCase();
  const match = ESTIMATE_NUMBER.exec(value);
  if (!match || Number(match[2]) === 0) return null;
  return match[1] ? value : String(Number(match[2]));
}

/** How the document prints it: "07 (SIETE)" for plain digits, as written when prefixed. */
export function estimateNumberText(value: string): string {
  if (!/^\d+$/.test(value)) return value;
  const number = Number(value);
  return `${String(number).padStart(2, "0")} (${cardinalInWords(number)})`;
}
