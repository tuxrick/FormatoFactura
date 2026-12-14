import type { CompletableField } from "@/modules/formats";

/** What each missing piece of data is, in the words of whoever fills it in. */
export const MISSING_FIELD_LABELS: Record<CompletableField, string> = {
  "issuer.address": "Domicilio de la empresa",
  "issuer.bank": "Banco de la empresa",
  "issuer.clabe": "CLABE interbancaria (18 dígitos)",
  "issuer.representative": "Nombre del representante legal que firma",
  "issuer.representativeTitle": "Cargo del representante legal",
  "recipient.address": "Domicilio del cliente o dependencia",
  "contract.number": "Número de contrato",
};

/**
 * Lines that tell what is missing and how to provide it on the command line:
 * in the request's `supplements`, under the key shown.
 */
export function describeMissingData(missing: CompletableField[]): string[] {
  if (missing.length === 0) return [];
  return [
    "Faltan datos que la factura no incluye:",
    ...missing.map((field) => `- ${MISSING_FIELD_LABELS[field]} → "supplements": { "${field}": "..." }`),
    'Agrégalos en la solicitud, dentro de "supplements", y vuelve a generar el PDF.',
  ];
}
