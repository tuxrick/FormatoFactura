import { describe, expect, it } from "vitest";
import {
  describeCfdiUse,
  describeCurrency,
  describePaymentForm,
  describePaymentMethod,
  describeTaxRegime,
  taxName,
} from "./sat-catalogs";

describe("catálogos del SAT", () => {
  it("antepone la clave a su descripción", () => {
    expect(describeTaxRegime("601")).toBe("601 - General de Ley Personas Morales");
    expect(describePaymentForm("99")).toBe("99 - Por definir");
    expect(describePaymentMethod("PPD")).toBe("PPD - Pago en parcialidades o diferido");
    expect(describeCfdiUse("G03")).toBe("G03 - Gastos en general");
    expect(describeCurrency("MXN")).toBe("MXN - Peso Mexicano");
  });

  it("deja la clave sola cuando no la conoce", () => {
    expect(describeTaxRegime("999")).toBe("999");
  });

  it("devuelve texto vacío cuando el CFDI no trae la clave", () => {
    expect(describePaymentForm(null)).toBe("");
    expect(describePaymentMethod(null)).toBe("");
  });

  it("nombra los impuestos por su clave", () => {
    expect(taxName("002")).toBe("IVA");
    expect(taxName("009")).toBe("009");
  });
});
