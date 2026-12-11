import type { CompletableField, PreviewBlocker, PreviewRowId, PreviewRowState } from "@/modules/formats";

/** Name of each row of the preview table. */
export const PREVIEW_ROW_LABELS: Record<PreviewRowId, string> = {
  "document-type": "Tipo de documento",
  issuer: "Empresa emisora",
  recipient: "Cliente",
  description: "Descripción",
  breakdown: "Importes",
  "budget-key": "Clave presupuestal",
  total: "Total",
  "issuer.address": "Domicilio de la empresa",
  "issuer.bank": "Banco",
  "issuer.clabe": "CLABE interbancaria",
  "issuer.representative": "Representante legal",
  "recipient.address": "Domicilio del cliente",
  "contract.number": "Número de contrato",
};

export const PREVIEW_STATE_LABELS: Record<PreviewRowState, string> = {
  ok: "Listo",
  captured: "Capturado",
  missing: "Falta",
};

export const BLOCKER_MESSAGES: Record<PreviewBlocker, string> = {
  "missing-estimate": "Captura el número de la estimación.",
  "invalid-budget-key": "Captura todas las columnas de la clave presupuestal.",
};

export const REVIEW_MESSAGES = {
  title: "Generar factura con formato",
  intro: "Sube el XML timbrado. Antes de generar el PDF verás cómo queda cada dato y cuáles faltan.",
  chooseXml: "Elegir XML",
  acceptedFile: "Solo el XML del CFDI (versión 4.0). El archivo no se guarda.",
  reading: "Leyendo la factura…",
  notXml: "Elige un archivo .xml.",
  changeXml: "Cambiar XML",
  company: "Empresa",
  companyNote: "Sale del RFC emisor del XML.",
  contract: "Contrato",
  agency: "Dependencia",
  noNumber: "Sin número",
  estimateSection: "Datos de la estimación",
  estimateNumber: "Número de estimación",
  periodFrom: "Periodo desde",
  periodTo: "Periodo hasta",
  billedFront: "Frente facturado",
  detected: "Detectado en el CFDI.",
  frontOptions: (count: number) =>
    `El CFDI menciona ${count} lugares de la obra; escribe o elige el que se factura.`,
  sanction: "Sanción",
  optional: "(opcional)",
  previewSection: "Antes y después",
  columns: { field: "Dato", before: "Antes (CFDI)", after: "Después (factura)", state: "Estado" },
  empty: "—",
  updating: "Actualizando…",
  generate: "Generar PDF",
  generating: "Generando…",
  missingFieldsWillBeOmitted: (labels: string[]) =>
    `La factura se generará sin: ${labels.join(", ")}. Puedes capturarlos en la tabla.`,
  generated: (fileName: string) => `Se descargó ${fileName}.`,
  generatedWithout: (labels: string[]) => `No incluye: ${labels.join(", ")}.`,
} as const;

export function missingLabels(fields: CompletableField[]): string[] {
  return fields.map((field) => PREVIEW_ROW_LABELS[field]);
}
