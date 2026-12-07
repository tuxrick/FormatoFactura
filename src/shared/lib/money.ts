/**
 * Money is handled as an integer number of cents so sums and comparisons are
 * exact. Decimal numbers are only used at the edges (parsing and display).
 */
export type Cents = number;

const DECIMAL_AMOUNT = /^(\d+)(?:\.(\d+))?$/;

/**
 * Converts a decimal string such as "1425602.86" to cents, rounding half up
 * when it has more than two decimals. Returns null when it is not an amount.
 */
export function parseAmountToCents(value: string): Cents | null {
  const match = DECIMAL_AMOUNT.exec(value.trim());
  if (!match) return null;

  const [, whole, fraction = ""] = match;
  const padded = fraction.padEnd(3, "0");
  const cents = Number(whole) * 100 + Number(padded.slice(0, 2));
  const roundsUp = Number(padded[2]) >= 5;
  return cents + (roundsUp ? 1 : 0);
}

const pesoFormat = new Intl.NumberFormat("es-MX", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats cents as Mexican pesos: 142560286 -> "$1,425,602.86". */
export function formatCents(cents: Cents): string {
  const sign = cents < 0 ? "-" : "";
  return `${sign}$${pesoFormat.format(Math.abs(cents) / 100)}`;
}
