import type { FormattedInvoice, InvoicePreviewData } from "@/modules/formats";
import type { PdfRenderer } from "../application/ports/pdf-renderer";

/** A made-up invoice already formatted, as the formats module would hand it over. */
export const SAMPLE_DOCUMENT: FormattedInvoice = {
  design: { layout: "band", primaryColor: "#1f2937", accentColors: ["#2563eb", "#9ca3af"], logo: null },
  title: "FACTURA",
  seriesFolio: "FAC 101",
  issuer: {
    name: "CONSTRUCTORA EJEMPLO",
    rfc: "CEJ010101AAA",
    lines: ["CALLE FICTICIA 123, C.P. 01000", "RÉGIMEN FISCAL: 601 - General de Ley Personas Morales"],
  },
  recipient: {
    name: "GOBIERNO DE EJEMPLO / DIRECCIÓN DE OBRAS",
    rfc: "GEJ020202BBB",
    lines: ["AVENIDA DE EJEMPLO 77, C.P. 06000"],
  },
  fiscalDetails: [
    { label: "FOLIO FISCAL", value: "11111111-2222-3333-4444-555555555555" },
    { label: "FECHA DE EMISIÓN", value: "2026-12-02 10:00:00" },
    { label: "USO CFDI", value: "I01 - Construcciones" },
  ],
  description: {
    paragraphs: ["RECIBÍ DEL GOBIERNO DE EJEMPLO LA CANTIDAD DE $1,160,000.00.", "REHABILITACIÓN DE BANQUETAS."],
    details: [{ label: "FRENTE FACTURADO", value: "FRENTE 01" }],
  },
  estimate: [
    [
      { label: "IMPORTE DE LA ESTIMACIÓN", amount: "$1,000,000.00" },
      { label: "SUBTOTAL", amount: "$1,160,000.00" },
    ],
    [{ label: "IMPORTE LÍQUIDO", amount: "$1,125,000.00" }],
  ],
  bankLines: ["BANCO: BANCO EJEMPLO", "CLABE INTERBANCARIA: 000000000000000001"],
  budgetKey: null,
  cfdiSummary: [
    { label: "SUBTOTAL", amount: "$1,000,000.00" },
    { label: "TOTAL", amount: "$1,125,000.00" },
  ],
  amountInWords: "UN MILLÓN CIENTO VEINTICINCO MIL PESOS 00/100 M.N.",
  paymentDetails: [{ label: "TIPO DE COMPROBANTE", value: "I - Ingreso" }],
  seals: {
    cfdi: "A".repeat(300),
    sat: "B".repeat(300),
    originalChain: "||1.1|11111111-2222-3333-4444-555555555555||",
  },
  qrContent: "https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx?id=X",
  signatures: [
    { heading: "CONTRATISTA", name: "C. PERSONA DE EJEMPLO", lines: ["APODERADO LEGAL"] },
    { heading: null, name: "ING. FUNCIONARIO DE EJEMPLO", lines: ["DIRECTOR"] },
  ],
  warnings: [],
  missing: [],
};

/** Test double of the PDF renderer: returns fixed bytes and remembers what it drew. */
export class FakePdfRenderer implements PdfRenderer {
  readonly rendered: FormattedInvoice[] = [];

  async render(document: FormattedInvoice): Promise<Uint8Array> {
    this.rendered.push(document);
    return new TextEncoder().encode("%PDF-fake");
  }
}

/** A made-up preview, as the preview endpoint would answer it. */
export const SAMPLE_PREVIEW: InvoicePreviewData = {
  invoice: { kind: "income", seriesFolio: "FAC 101", uuid: "11111111-2222-3333-4444-555555555555" },
  company: { rfc: "CEJ010101AAA", name: "CONSTRUCTORA EJEMPLO" },
  contracts: [
    {
      id: "EJ-OBRA-001-2026",
      number: "EJ-OBRA-001-2026",
      agencyName: "GOBIERNO DE EJEMPLO / DIRECCIÓN DE OBRAS",
      worksDescription: "REHABILITACIÓN DE BANQUETAS.",
    },
    {
      id: "ej-bacheo",
      number: null,
      agencyName: "GOBIERNO DE EJEMPLO / DIRECCIÓN DE OBRAS",
      worksDescription: "BACHEO.",
    },
  ],
  contractId: "EJ-OBRA-001-2026",
  unlistedContract: null,
  agencies: [{ id: "ejemplo-obras", name: "GOBIERNO DE EJEMPLO / DIRECCIÓN DE OBRAS" }],
  agency: { id: "ejemplo-obras", name: "GOBIERNO DE EJEMPLO / DIRECCIÓN DE OBRAS", budgetKeyColumns: [], sanctionLabel: null },
  preview: {
    rows: [
      { id: "document-type", before: ["I - Ingreso"], after: ["FACTURA"], state: "ok", field: null, suggestion: null },
      { id: "recipient", before: ["GOBIERNO DE EJEMPLO"], after: ["GOBIERNO DE EJEMPLO / DIRECCIÓN DE OBRAS"], state: "ok", field: null, suggestion: null },
      { id: "issuer.bank", before: [], after: ["BANCO CAPTURADO"], state: "captured", field: "issuer.bank", suggestion: null },
      { id: "issuer.clabe", before: [], after: [], state: "missing", field: "issuer.clabe", suggestion: null },
    ],
    missing: ["issuer.clabe"],
    warnings: [],
  },
  blockers: [],
  detected: {
    estimateNumber: null,
    estimatePeriod: null,
    contractPeriod: null,
    contractNumber: null,
    worksDescription: null,
    workFronts: [],
  },
};
