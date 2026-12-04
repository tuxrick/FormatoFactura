import { describe, expect, it } from "vitest";
import { findRejectionReason, INVOICE_FILE_POLICY } from "./invoice-file-policy";

const validPdf = { name: "factura.pdf", contentType: "application/pdf", size: 1024 };

describe("findRejectionReason", () => {
  it.each([
    ["un PDF", { ...validPdf }],
    ["un JPG", { name: "ticket.jpg", contentType: "image/jpeg", size: 1024 }],
    ["un JPEG", { name: "ticket.jpeg", contentType: "image/jpeg", size: 1024 }],
    ["un PNG", { name: "escaneo.png", contentType: "image/png", size: 1024 }],
    ["una extensión en mayúsculas", { ...validPdf, name: "FACTURA.PDF" }],
  ])("acepta %s", (_label, file) => {
    expect(findRejectionReason(file)).toBeNull();
  });

  it("acepta un archivo sin tipo de contenido si la extensión es válida", () => {
    expect(findRejectionReason({ ...validPdf, contentType: "" })).toBeNull();
  });

  it("acepta un archivo que pesa exactamente el máximo", () => {
    const file = { ...validPdf, size: INVOICE_FILE_POLICY.maxSizeBytes };
    expect(findRejectionReason(file)).toBeNull();
  });

  it("rechaza un tipo de contenido no admitido", () => {
    const file = { name: "cotizacion.docx", contentType: "application/msword", size: 1024 };
    expect(findRejectionReason(file)).toBe("unsupported-format");
  });

  it("rechaza una extensión no admitida aunque el tipo de contenido sea válido", () => {
    expect(findRejectionReason({ ...validPdf, name: "factura.exe" })).toBe("unsupported-format");
  });

  it("rechaza una extensión válida con un tipo de contenido no admitido", () => {
    expect(findRejectionReason({ ...validPdf, contentType: "text/html" })).toBe(
      "unsupported-format",
    );
  });

  it("rechaza un archivo sin extensión ni tipo de contenido", () => {
    expect(findRejectionReason({ name: "factura", contentType: "", size: 1024 })).toBe(
      "unsupported-format",
    );
  });

  it("rechaza un archivo vacío", () => {
    expect(findRejectionReason({ ...validPdf, size: 0 })).toBe("empty-file");
  });

  it("rechaza un archivo que supera el máximo por un byte", () => {
    const file = { ...validPdf, size: INVOICE_FILE_POLICY.maxSizeBytes + 1 };
    expect(findRejectionReason(file)).toBe("too-large");
  });

  it("informa el formato antes que el tamaño cuando fallan ambos", () => {
    const file = {
      name: "video.mp4",
      contentType: "video/mp4",
      size: INVOICE_FILE_POLICY.maxSizeBytes + 1,
    };
    expect(findRejectionReason(file)).toBe("unsupported-format");
  });
});
