/**
 * Calendar dates travel as ISO strings ("2026-11-01"), without time zone, so
 * a date never shifts a day when it crosses servers.
 */
export type IsoDate = string;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const MONTHS = [
  "ENERO",
  "FEBRERO",
  "MARZO",
  "ABRIL",
  "MAYO",
  "JUNIO",
  "JULIO",
  "AGOSTO",
  "SEPTIEMBRE",
  "OCTUBRE",
  "NOVIEMBRE",
  "DICIEMBRE",
];

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** True for a real calendar date written as YYYY-MM-DD. */
export function isIsoDate(value: string): value is IsoDate {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

/** "2026-11-01" -> "01 DE NOVIEMBRE DE 2026". */
export function formatLongDate(date: IsoDate): string {
  if (!isIsoDate(date)) {
    throw new RangeError(`Fecha inválida: ${date}`);
  }
  const [year, month, day] = date.split("-");
  return `${day} DE ${MONTHS[Number(month) - 1]} DE ${year}`;
}

/** "2026-12-02T10:12:35" -> "2026-12-02 10:12:35": an issued timestamp as printed. */
export function formatTimestamp(value: string): string {
  return value.replace("T", " ");
}
