/**
 * Descriptions of the SAT codes an estimate invoice prints. Only the codes
 * these invoices use are listed; an unknown code is printed on its own.
 */
const TAX_REGIMES: Record<string, string> = {
  "601": "General de Ley Personas Morales",
  "603": "Personas Morales con Fines no Lucrativos",
  "605": "Sueldos y Salarios e Ingresos Asimilados a Salarios",
  "606": "Arrendamiento",
  "612": "Personas Físicas con Actividades Empresariales y Profesionales",
  "621": "Incorporación Fiscal",
  "626": "Régimen Simplificado de Confianza",
};

const PAYMENT_FORMS: Record<string, string> = {
  "01": "Efectivo",
  "02": "Cheque nominativo",
  "03": "Transferencia electrónica de fondos",
  "04": "Tarjeta de crédito",
  "17": "Compensación",
  "28": "Tarjeta de débito",
  "99": "Por definir",
};

const PAYMENT_METHODS: Record<string, string> = {
  PUE: "Pago en una sola exhibición",
  PPD: "Pago en parcialidades o diferido",
};

const CFDI_USES: Record<string, string> = {
  G01: "Adquisición de mercancías",
  G02: "Devoluciones, descuentos o bonificaciones",
  G03: "Gastos en general",
  I01: "Construcciones",
  I02: "Mobiliario y equipo de oficina por inversiones",
  I08: "Otra maquinaria y equipo",
  S01: "Sin efectos fiscales",
  CP01: "Pagos",
};

const CURRENCIES: Record<string, string> = {
  MXN: "Peso Mexicano",
  USD: "Dólar americano",
};

const TAXES: Record<string, string> = {
  "001": "ISR",
  "002": "IVA",
  "003": "IEPS",
};

function describe(catalog: Record<string, string>, code: string | null): string {
  if (code === null) return "";
  const description = catalog[code];
  return description ? `${code} - ${description}` : code;
}

export const describeTaxRegime = (code: string) => describe(TAX_REGIMES, code);
export const describePaymentForm = (code: string | null) => describe(PAYMENT_FORMS, code);
export const describePaymentMethod = (code: string | null) => describe(PAYMENT_METHODS, code);
export const describeCfdiUse = (code: string) => describe(CFDI_USES, code);
export const describeCurrency = (code: string) => describe(CURRENCIES, code);

/** Short name of a tax: "002" -> "IVA". */
export function taxName(code: string): string {
  return TAXES[code] ?? code;
}
