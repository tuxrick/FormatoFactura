import { describe, expect, it } from "vitest";
import { FILE_INPUT_ACCEPT, UPLOAD_MESSAGES } from "./messages";

describe("UPLOAD_MESSAGES", () => {
  it("describe los formatos y el tamaño máximo según la política", () => {
    expect(UPLOAD_MESSAGES.acceptedFiles).toBe("PDF, JPG o PNG. Hasta 20 MB por archivo.");
  });

  it("tiene un texto para cada motivo de fallo", () => {
    expect(UPLOAD_MESSAGES.failure).toEqual({
      "unsupported-format": "Formato no admitido",
      "empty-file": "Archivo vacío",
      "too-large": "Supera 20 MB",
      "network-error": "Error de red",
      "storage-unavailable": "Almacenamiento no disponible",
      unknown: "No se pudo subir",
    });
  });
});

describe("FILE_INPUT_ACCEPT", () => {
  it("incluye los tipos de contenido y las extensiones admitidas", () => {
    expect(FILE_INPUT_ACCEPT.split(",")).toEqual([
      "application/pdf",
      "image/jpeg",
      "image/png",
      ".pdf",
      ".jpg",
      ".jpeg",
      ".png",
    ]);
  });
});
