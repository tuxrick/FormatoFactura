import type { Cents } from "./money";

const UNITS = ["", "UN", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE"];
const TEN_TO_TWENTY_NINE = [
  "DIEZ",
  "ONCE",
  "DOCE",
  "TRECE",
  "CATORCE",
  "QUINCE",
  "DIECISÉIS",
  "DIECISIETE",
  "DIECIOCHO",
  "DIECINUEVE",
  "VEINTE",
  "VEINTIÚN",
  "VEINTIDÓS",
  "VEINTITRÉS",
  "VEINTICUATRO",
  "VEINTICINCO",
  "VEINTISÉIS",
  "VEINTISIETE",
  "VEINTIOCHO",
  "VEINTINUEVE",
];
const TENS = [
  "",
  "",
  "",
  "TREINTA",
  "CUARENTA",
  "CINCUENTA",
  "SESENTA",
  "SETENTA",
  "OCHENTA",
  "NOVENTA",
];
const HUNDREDS = [
  "",
  "CIENTO",
  "DOSCIENTOS",
  "TRESCIENTOS",
  "CUATROCIENTOS",
  "QUINIENTOS",
  "SEISCIENTOS",
  "SETECIENTOS",
  "OCHOCIENTOS",
  "NOVECIENTOS",
];

const MAX_PESOS = 999_999_999_999;

function joinWords(...parts: string[]): string {
  return parts.filter(Boolean).join(" ");
}

function belowHundred(value: number): string {
  if (value < 10) return UNITS[value];
  if (value < 30) return TEN_TO_TWENTY_NINE[value - 10];
  const tens = TENS[Math.floor(value / 10)];
  const unit = value % 10;
  return unit === 0 ? tens : `${tens} Y ${UNITS[unit]}`;
}

function belowThousand(value: number): string {
  if (value === 100) return "CIEN";
  return joinWords(HUNDREDS[Math.floor(value / 100)], belowHundred(value % 100));
}

function thousandsInWords(thousands: number): string {
  if (thousands === 0) return "";
  // Spanish says "MIL", never "UN MIL".
  return thousands === 1 ? "MIL" : `${belowThousand(thousands)} MIL`;
}

function belowMillion(value: number): string {
  return joinWords(thousandsInWords(Math.floor(value / 1000)), belowThousand(value % 1000));
}

function millionsInWords(millions: number): string {
  if (millions === 0) return "";
  return millions === 1 ? "UN MILLÓN" : `${belowMillion(millions)} MILLONES`;
}

function integerInWords(value: number): string {
  if (value === 0) return "CERO";
  return joinWords(
    millionsInWords(Math.floor(value / 1_000_000)),
    belowMillion(value % 1_000_000),
  );
}

/**
 * Writes a whole number on its own, as in "ESTIMACIÓN No. 21 (VEINTIUNO)".
 * Before a noun Spanish shortens "UNO" to "UN"; standing alone it does not.
 */
export function cardinalInWords(value: number): string {
  if (!Number.isInteger(value) || value < 0 || value > MAX_PESOS) {
    throw new RangeError(`Número fuera de rango para escribirlo con letra: ${value}`);
  }
  return integerInWords(value).replace(/VEINTIÚN$/, "VEINTIUNO").replace(/\bUN$/, "UNO");
}

/**
 * Writes an amount in Mexican pesos the way invoices state it:
 * 48181659 -> "CUATROCIENTOS OCHENTA Y UN MIL OCHOCIENTOS DIECISÉIS PESOS 59/100 M.N."
 */
export function amountInWords(cents: Cents): string {
  if (!Number.isInteger(cents) || cents < 0 || cents > MAX_PESOS * 100 + 99) {
    throw new RangeError(`Importe fuera de rango para escribirlo con letra: ${cents}`);
  }

  const pesos = Math.floor(cents / 100);
  const centavos = String(cents % 100).padStart(2, "0");
  // Exact millions take "DE": "UN MILLÓN DE PESOS".
  const connector = pesos !== 0 && pesos % 1_000_000 === 0 ? " DE" : "";
  const currency = pesos === 1 ? "PESO" : "PESOS";

  return `${integerInWords(pesos)}${connector} ${currency} ${centavos}/100 M.N.`;
}
