import { isIsoDate, type IsoDate } from "@/shared/lib/dates";

/**
 * What the concept description of a CFDI says, in free text, about the
 * estimate it bills. Every company writes it its own way, so each value is a
 * hint for a person to confirm, never a certainty; null when not found.
 */
export interface DateRangeHint {
  from: IsoDate;
  to: IsoDate;
}

export interface DescriptionHints {
  /** As written, e.g. "3" or "ED-07"; plain digits without leading zeros. */
  estimateNumber: string | null;
  estimatePeriod: DateRangeHint | null;
  contractPeriod: DateRangeHint | null;
  contractNumber: string | null;
  /** What the works are about, as quoted after "RELATIVO A", "REFERENTE A" and the like. */
  worksDescription: string | null;
  /**
   * Places the works list, such as "10-200 PUEBLO SANTA LUCIA XANTEPEC". The
   * billed front is usually one of them.
   */
  workFronts: string[];
}

export const NO_HINTS: DescriptionHints = {
  estimateNumber: null,
  estimatePeriod: null,
  contractPeriod: null,
  contractNumber: null,
  worksDescription: null,
  workFronts: [],
};

const MONTHS: Record<string, number> = {
  ENE: 1, ENERO: 1,
  FEB: 2, FEBRERO: 2,
  MAR: 3, MARZO: 3,
  ABR: 4, ABRIL: 4,
  MAY: 5, MAYO: 5,
  JUN: 6, JUNIO: 6,
  JUL: 7, JULIO: 7,
  AGO: 8, AGOSTO: 8,
  SEP: 9, SEPT: 9, SEPTIEMBRE: 9, SETIEMBRE: 9,
  OCT: 10, OCTUBRE: 10,
  NOV: 11, NOVIEMBRE: 11,
  DIC: 12, DICIEMBRE: 12,
};

const MONTH_NAMES = Object.keys(MONTHS)
  .sort((a, b) => b.length - a.length)
  .join("|");

/** "28/10/2026", "05-OCT-26", "16/SEPTIEMBRE/2026", "01 DE NOVIEMBRE DE 2026", "12 DE AGOSTO". */
const DATE = String.raw`(?:(\d{1,2})\s*[/-]\s*(\d{1,2})\s*[/-]\s*(\d{4}|\d{2})(?!\d)|(\d{1,2})\s*(?:DE\s+|[/-]\s*)?(${MONTH_NAMES})\.?(?:\s*(?:DE\s+|DEL\s+|[/-]\s*)?(\d{4}|\d{2})(?![\d-]))?)`;

const DATE_RANGE = new RegExp(String.raw`(?<![\d-])${DATE}\s+AL\s+${DATE}`, "g");

/** Plain digits lose their leading zeros; a prefixed number keeps its form; zero is no number. */
function estimateNumberOf(raw: string | undefined): string | null {
  if (!raw) return null;
  const digits = /\d+$/.exec(raw)?.[0] ?? "";
  if (Number(digits) === 0) return null;
  return raw === digits ? String(Number(digits)) : raw;
}

/** The number may carry the agency's prefix, as in "ESTIMACIÓN NO. ED-07". */
const ESTIMATE_NUMBER = /ESTIM(?:ACION|\.)\s*(?:N[O°º]\s*\.?\s*:?\s*)?((?:[A-Z]{1,6}-)?\d{1,3})(?![\d/-])/;

/** A space may follow a hyphen, as in "EJ-MUN- FONDO-024-2026"; it is dropped. */
const CONTRACT_NUMBER = /CONTRATO\s*(?:N[O°º]\s*\.?\s*:?\s*)?([A-Z0-9]+(?:-[ \t]?[A-Z0-9]+)+)/;

/** Where the works description starts: "RELATIVO A:", "REFERENTE A", "CON RELACION A LA". */
const WORKS_INTRO = /(?:RELATIV[OA] A|REFERENTE A|CON RELACION A(?:\s+(?:LA|LAS|LOS|EL)(?=\s))?|DE LA OBRA)\s*:?\s*/;

/** Where it ends: the periods or the contract that usually follow it. */
const WORKS_END = /[\s.,;]*(?:CON UN PERIODO|POR UN PERIODO|PERIODO DE|PERIODO DEL|BAJO EL CONTRATO)/;

const WORK_FRONT = /(?<![\d-])\d{2}-\d{3}(?![\d-])/g;

/** Uppercase without accents, one char per char, so positions match the original text. */
function normalize(text: string): string {
  return text.split("").map((char) => char.normalize("NFD")[0].toUpperCase()).join("");
}

function year(value: string | undefined): number | null {
  if (value === undefined) return null;
  return value.length === 2 ? 2000 + Number(value) : Number(value);
}

interface PartialDate {
  day: number;
  month: number;
  year: number | null;
}

/** Reads one DATE match starting at `offset` of the capture groups. */
function partialDate(groups: (string | undefined)[], offset: number): PartialDate {
  const [day, month, numericYear, namedDay, monthName, namedYear] = groups.slice(offset, offset + 6);
  return day !== undefined
    ? { day: Number(day), month: Number(month), year: year(numericYear) }
    : { day: Number(namedDay), month: MONTHS[monthName as string], year: year(namedYear) };
}

function isoDate({ day, month, year }: PartialDate & { year: number }): IsoDate | null {
  const date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return isIsoDate(date) ? date : null;
}

/** "16 DE NOVIEMBRE AL 30 DE NOVIEMBRE 2026": the start takes the end's year. */
function dateRange(start: PartialDate, end: PartialDate): DateRangeHint | null {
  if (end.year === null) return null;
  const startYear = start.year ?? (start.month > end.month ? end.year - 1 : end.year);
  const from = isoDate({ ...start, year: startYear });
  const to = isoDate({ ...end, year: end.year });
  return from && to && from <= to ? { from, to } : null;
}

type RangeKind = "estimate" | "contract" | "other";

/** The label closest before a range says what it is: "PERIODO DE ESTIMACION DEL ...". */
function rangeKind(label: string): RangeKind {
  const positions: [RangeKind, number][] = [
    ["estimate", Math.max(label.lastIndexOf("ESTIMACION"), label.lastIndexOf("EJECUCION"))],
    ["contract", label.lastIndexOf("CONTRA")],
    ["other", label.lastIndexOf("CONVENIO")],
  ];
  const [kind, position] = positions.reduce((best, item) => (item[1] > best[1] ? item : best));
  return position < 0 ? "other" : kind;
}

function periods(text: string) {
  const found: Record<RangeKind, DateRangeHint | null> = { estimate: null, contract: null, other: null };
  let previousEnd = 0;
  for (const match of text.matchAll(DATE_RANGE)) {
    const groups = match.slice(1);
    const range = dateRange(partialDate(groups, 0), partialDate(groups, 6));
    const kind = rangeKind(text.slice(previousEnd, match.index));
    previousEnd = match.index + match[0].length;
    if (range && found[kind] === null) found[kind] = range;
  }
  return found;
}

/** Each place code with its name, up to the next comma, semicolon or code. */
function workFronts(original: string, text: string): string[] {
  const starts = [...text.matchAll(WORK_FRONT)].map((match) => match.index);
  const fronts = starts.map((start, index) => {
    const end = Math.min(starts[index + 1] ?? original.length, ...[",", ";", "\n"].map((stop) => {
      const at = original.indexOf(stop, start);
      return at < 0 ? original.length : at;
    }));
    return original.slice(start, end).replace(/["'”’]+/g, "").replace(/[\s.]+$/, "").replace(/\s+/g, " ");
  });
  return [...new Set(fronts)];
}

/** The quoted works description, without its quotes; null if there is no intro. */
function worksDescription(original: string, text: string): string | null {
  const intro = WORKS_INTRO.exec(text);
  if (!intro) return null;
  const start = intro.index + intro[0].length;
  const end = WORKS_END.exec(text.slice(start));
  const value = original
    .slice(start, end ? start + end.index : original.length)
    .replace(/^["'“”‘’«\s]+/, "")
    .replace(/["'“”‘’»\s.,;:]+$/, "")
    .replace(/\s+/g, " ");
  return value === "" ? null : value;
}

/** Looks in the concept description for the estimate data people usually write there. */
export function readDescriptionHints(description: string): DescriptionHints {
  const text = normalize(description);
  const { estimate, contract } = periods(text);
  const estimateNumber = ESTIMATE_NUMBER.exec(text)?.[1];
  const contractNumber = CONTRACT_NUMBER.exec(text)?.[1];
  return {
    estimateNumber: estimateNumberOf(estimateNumber),
    estimatePeriod: estimate,
    contractPeriod: contract,
    contractNumber: contractNumber?.replace(/\s+/g, "") ?? null,
    worksDescription: worksDescription(description, text),
    workFronts: workFronts(description, text),
  };
}
