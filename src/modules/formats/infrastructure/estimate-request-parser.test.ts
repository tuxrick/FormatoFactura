import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SAMPLE_REQUEST } from "../testing/catalog-fixtures";
import { parseEstimateDraft, parseEstimateRequest } from "./estimate-request-parser";

const EXAMPLE_REQUEST = JSON.parse(
  readFileSync(path.resolve("catalog.example/requests/sample-estimate.json"), "utf8"),
);

describe("parseEstimateRequest", () => {
  it("lee la solicitud de ejemplo del repositorio", () => {
    expect(parseEstimateRequest(EXAMPLE_REQUEST)).toEqual({ ok: true, request: SAMPLE_REQUEST });
  });

  it("completa con valores por omisión lo opcional", () => {
    expect(parseEstimateRequest({ contractId: "C-1" })).toEqual({
      ok: true,
      request: {
        contractId: "C-1",
        unlistedContract: null,
        estimate: null,
        billedFront: null,
        sanctionAmount: 0,
        budgetKey: [],
        supplements: {},
      },
    });
  });

  it("acepta datos capturados para lo que falta en el catálogo", () => {
    const result = parseEstimateRequest({
      contractId: "C-1",
      supplements: { "issuer.address": " CALLE 1 ", "issuer.clabe": "012180000000000001" },
    });
    expect(result).toMatchObject({
      ok: true,
      request: { supplements: { "issuer.address": "CALLE 1", "issuer.clabe": "012180000000000001" } },
    });
  });

  it("rechaza datos capturados desconocidos o una CLABE inválida", () => {
    const result = parseEstimateRequest({
      contractId: "C-1",
      supplements: { "otro.campo": "x", "issuer.clabe": "123" },
    });
    expect(result.ok ? [] : result.problems).toEqual(
      expect.arrayContaining(["supplements.issuer.clabe: La CLABE tiene 18 dígitos"]),
    );
    expect(result.ok).toBe(false);
  });

  it("acepta una estimación sin periodo", () => {
    const result = parseEstimateRequest({ contractId: "C-1", estimate: { number: "3" } });
    expect(result).toMatchObject({ ok: true, request: { estimate: { number: "3", period: null } } });
  });

  it("acepta el número de estimación como número o como texto con prefijo", () => {
    expect(parseEstimateRequest({ contractId: "C-1", estimate: { number: 3 } })).toMatchObject({
      ok: true,
      request: { estimate: { number: "3" } },
    });
    expect(parseEstimateRequest({ contractId: "C-1", estimate: { number: "ed-07" } })).toMatchObject({
      ok: true,
      request: { estimate: { number: "ED-07" } },
    });
    expect(parseEstimateRequest({ contractId: "C-1", estimate: { number: "ORDINARIA" } }).ok).toBe(false);
  });

  it("lee la clave presupuestal en renglones, o como un solo renglón si viene plana", () => {
    expect(parseEstimateRequest({ contractId: "C-1", budgetKey: [["2026", " 6141 "], ["", "6152"]] })).toMatchObject({
      ok: true,
      request: { budgetKey: [["2026", "6141"], ["", "6152"]] },
    });
    expect(parseEstimateRequest({ contractId: "C-1", budgetKey: ["2026", "6141"] })).toMatchObject({
      ok: true,
      request: { budgetKey: [["2026", "6141"]] },
    });
  });

  it("convierte la sanción a centavos", () => {
    const result = parseEstimateRequest({ contractId: "C-1", sanctionAmount: "1250.50" });
    expect(result).toMatchObject({ ok: true, request: { sanctionAmount: 125050 } });
  });

  it("explica cada problema de una solicitud inválida", () => {
    const result = parseEstimateRequest({
      contractId: "",
      estimate: { number: "0", period: { from: "2026-02-30", to: "2026-03-01" } },
      sanctionAmount: "-5",
    });

    expect(result.ok).toBe(false);
    expect(result.ok ? [] : result.problems).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^contractId:/),
        expect.stringMatching(/^estimate\.number:/),
        "estimate.period.from: Debe ser una fecha AAAA-MM-DD válida",
        "sanctionAmount: Debe ser un importe como 1250.50",
      ]),
    );
  });

  it("rechaza algo que no es un objeto", () => {
    expect(parseEstimateRequest("hola")).toMatchObject({ ok: false });
  });
});

describe("parseEstimateRequest con un contrato que no está en el catálogo", () => {
  const UNLISTED = {
    number: "EJ-OBRA-051-2026",
    agencyId: "ejemplo-obras",
    worksDescription: "PASO PEATONAL",
    period: { from: "2026-08-26", to: "2026-10-09" },
  };

  it("acepta el contrato descrito y convierte su importe", () => {
    const result = parseEstimateRequest({ unlistedContract: { ...UNLISTED, contractedAmount: "1250.50" } });

    expect(result).toMatchObject({
      ok: true,
      request: { contractId: null, unlistedContract: { ...UNLISTED, contractedAmount: 125050 } },
    });
  });

  it("pide uno de los dos: el contrato del catálogo o el descrito", () => {
    expect(parseEstimateRequest({})).toMatchObject({ ok: false });
    expect(parseEstimateRequest({ contractId: "C-1", unlistedContract: UNLISTED })).toMatchObject({ ok: false });
  });

  it("pide el contrato descrito completo", () => {
    const result = parseEstimateRequest({ unlistedContract: { ...UNLISTED, agencyId: "" } });

    expect(result).toMatchObject({ ok: false, problems: [expect.stringContaining("unlistedContract.agencyId")] });
  });
});

describe("parseEstimateDraft", () => {
  it("acepta un contrato descrito a medias, con lo vacío como null", () => {
    expect(
      parseEstimateDraft({ unlistedContract: { number: " EJ-051 ", agencyId: "", worksDescription: null } }),
    ).toMatchObject({
      ok: true,
      draft: {
        unlistedContract: {
          number: "EJ-051",
          agencyId: null,
          worksDescription: null,
          period: null,
          contractedAmount: null,
        },
      },
    });
  });

  it("acepta una solicitud sin contrato elegido", () => {
    expect(parseEstimateDraft({})).toEqual({
      ok: true,
      draft: {
        contractId: null,
        unlistedContract: null,
        estimate: null,
        billedFront: null,
        sanctionAmount: 0,
        budgetKey: [],
        supplements: {},
      },
    });
  });

  it("valida lo demás igual que una solicitud", () => {
    expect(parseEstimateDraft({ contractId: "C-1", estimate: { number: "0" } })).toEqual({
      ok: false,
      problems: [expect.stringContaining("estimate.number")],
    });
  });
});
