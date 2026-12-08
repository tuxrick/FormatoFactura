import { describe, expect, it } from "vitest";
import { SAMPLE_AGENCY, SAMPLE_COMPANY, SAMPLE_CONTRACT } from "../testing/catalog-fixtures";
import { completeData } from "./missing-data";

describe("completeData", () => {
  it("usa el catálogo cuando tiene el dato", () => {
    const data = completeData(SAMPLE_COMPANY, SAMPLE_AGENCY, SAMPLE_CONTRACT, { "issuer.address": "OTRA" });

    expect(data.values["issuer.address"]).toBe(SAMPLE_COMPANY.address);
    expect(data.sources["issuer.address"]).toBe("catalog");
    expect(data.missing).toEqual([]);
  });

  it("usa lo capturado cuando el catálogo no lo tiene, y dice qué sigue faltando", () => {
    const data = completeData(
      { ...SAMPLE_COMPANY, address: null, bankAccount: null },
      SAMPLE_AGENCY,
      { ...SAMPLE_CONTRACT, number: null },
      { "issuer.address": "  CALLE 1  ", "issuer.bank": "   " },
    );

    expect(data.values["issuer.address"]).toBe("CALLE 1");
    expect(data.sources).toMatchObject({
      "issuer.address": "supplement",
      "issuer.bank": null,
      "issuer.clabe": null,
      "contract.number": null,
    });
    expect(data.missing).toEqual(["issuer.bank", "issuer.clabe", "contract.number"]);
  });
});
