import { describe, expect, it } from "vitest";
import { describeDocumentFailure } from "./failure-messages";

describe("describeDocumentFailure", () => {
  it("explica por qué no se pudo leer el XML", () => {
    expect(describeDocumentFailure({ step: "read", reason: "not-stamped" })).toBe(
      "El CFDI no está timbrado.",
    );
  });

  it("explica por qué no se pudo aplicar el formato", () => {
    expect(describeDocumentFailure({ step: "format", reason: "contract-of-another-recipient" })).toBe(
      "El receptor del CFDI no es la dependencia del contrato.",
    );
  });
});
