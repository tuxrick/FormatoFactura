import type { DocumentFailure } from "../application/create-invoice-document";

const READ_MESSAGES: Record<Extract<DocumentFailure, { step: "read" }>["reason"], string> = {
  "malformed-xml": "El archivo no es un XML válido.",
  "not-cfdi": "El XML no es un CFDI.",
  "unsupported-version": "Solo se aceptan CFDI versión 4.0.",
  "unsupported-kind": "Solo se aceptan facturas de ingreso y notas de crédito.",
  "not-stamped": "El CFDI no está timbrado.",
  incomplete: "Al CFDI le faltan datos obligatorios o tiene importes inválidos.",
};

const FORMAT_MESSAGES: Record<Extract<DocumentFailure, { step: "format" }>["reason"], string> = {
  "unknown-contract": "El contrato no está en el catálogo.",
  "unknown-company": "La empresa emisora no está en el catálogo.",
  "contract-of-another-company": "El contrato pertenece a otra empresa.",
  "unknown-agency": "La dependencia del contrato no está en el catálogo.",
  "contract-of-another-recipient": "El receptor del CFDI no es la dependencia del contrato.",
  "missing-estimate": "Falta el número y el periodo de la estimación.",
  "invalid-budget-key": "La clave presupuestal no tiene un valor por cada columna.",
  "no-contract-for-recipient": "La empresa no tiene en el catálogo un contrato con el cliente de este CFDI.",
};

/** Explains in Spanish why the document could not be generated. */
export function describeDocumentFailure(failure: DocumentFailure): string {
  return failure.step === "read" ? READ_MESSAGES[failure.reason] : FORMAT_MESSAGES[failure.reason];
}

/** The server cannot read the company catalog: a setup problem, not the user's. */
export const CATALOG_UNAVAILABLE =
  "El catálogo de empresas no está disponible en el servidor. Avisa a quien administra el sistema.";
