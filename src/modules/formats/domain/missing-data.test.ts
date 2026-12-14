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

  it("prefiere al representante capturado, porque el del catálogo solo es una sugerencia", () => {
    const data = completeData(SAMPLE_COMPANY, SAMPLE_AGENCY, SAMPLE_CONTRACT, {
      "issuer.representative": "C. OTRA PERSONA",
      "issuer.representativeTitle": SAMPLE_COMPANY.legalRepresentative?.title,
    });

    expect(data.values["issuer.representative"]).toBe("C. OTRA PERSONA");
    expect(data.sources["issuer.representative"]).toBe("supplement");
    // Capturar lo mismo que dice el catálogo no cuenta como un cambio.
    expect(data.sources["issuer.representativeTitle"]).toBe("catalog");
    expect(data.catalog["issuer.representative"]).toBe(SAMPLE_COMPANY.legalRepresentative?.name);
  });

  it("sugiere REPRESENTANTE LEGAL como cargo cuando el catálogo no trae representante", () => {
    const data = completeData({ ...SAMPLE_COMPANY, legalRepresentative: null }, SAMPLE_AGENCY, SAMPLE_CONTRACT, {});

    expect(data.values["issuer.representativeTitle"]).toBe("REPRESENTANTE LEGAL");
    expect(data.missing).toEqual(["issuer.representative"]);
  });
});
