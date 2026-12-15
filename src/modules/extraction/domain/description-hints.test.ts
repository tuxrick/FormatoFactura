import { describe, expect, it } from "vitest";
import { NO_HINTS, readDescriptionHints } from "./description-hints";

/*
 * Made-up descriptions written the ways the real ones are: each company words
 * the estimate, the dates and the contract differently.
 */
const SLASHED_DATES =
  'RECIBÍ DEL GOBIERNO DE EJEMPLO, LA CANTIDAD DE: $1,000.00 (MIL PESOS 00/100 M.N.) INCLUYE I.V.A.  POR CONCEPTO DE PAGO DE LA ESTIMACIÓN NO. 01  (UNO) , DEL CONTRATO NO: EJ-OBRA-IR-1-033-2026, RELATIVO A:  "BANQUETAS". CON UN PERIODO DE ESTIMACIÓN DEL 28/10/2026 AL 15/11/2026. CON UN PERIODO DE CONTRATO DE 28/10/2026 AL 31/12/2026.';

const ABBREVIATED_MONTHS =
  "RECIBÍ DEL GOBIERNO DE EJEMPLO LA CANTIDAD DE $9,000.00 CON I.V.A., POR CONCEPTO DE PAGO DE LA ESTIMACIÓN No. 02 (DOS) DEL CONTRATO EJ-OBRA-LPN-019-2026 CON NUMERIO DE CONVENIO EJ-OBRA-LPN-019-2026-CONV-01 REFERENTE A: 'MERCADOS. PERIODO DE LA ESTIMACIÓN: 01-NOV-26 AL 30-NOV-26. PERIODO DE CONTRATO DEL 05-oct-26 AL 25-DIC-26.  PERIODO DEL CONVENIO 30-OCT-26 AL 25-DIC-26";

const LONG_DATES_CONTRACT_FIRST =
  "RECIBI DEL GOBIERNO DE EJEMPLO, LA CANTIDAD DE  $ 2,000.00  INCLUYE I.V.A: POR CONCEPTO DE PAGO DE LA ESTIMACION No. 2 (DOS) DEL CONTRATO No.  EJ-OBRA-AD-047-2026  CASAS DEL ADULTO MAYOR. CON UN PERIODO CONTRACTUAL DEL 01 DE NOVIEMBRE DE 2026 AL 31 DE DICIEMBRE DE 2026, PERIODO DE ESTIMACIÓN DEL 16 DE NOVIEMBRE AL 30 DE NOVIEMBRE 2026";

const SHORT_ESTIMATE_ONLY_CONTRACT_PERIOD =
  'RECIBÍ DEL MUNICIPIO DE EJEMPLO LA CANTIDAD DE $380871.22 INCLUYE I.V.A; POR CONCEPTO DEL PAGO DE LA ESTIM. 01 DEL CONTRATO MUN-DOP-034-2026 RELATIVO A "PAVIMENTO DEL KM 0+000 AL KM 0+370." CON UN PERIODO CONTRACTUAL DEL 29 DE OCTUBRE DE 2026 AL 18 DE DICIEMBRE DEL 2026.';

const EXECUTION_PERIOD_WITH_LINE_BREAKS =
  "POR LA ESTIMACIÓN 01, POR EL PERIODO DE EJECUCIÓN COMPRENDIDO ENTRE\nEL DÍA 12 DE AGOSTO AL 31 DE\nAGOSTO DE 2026 POR LA REHABILITACION DE CARRILES";

const WORK_FRONTS =
  "RECIBI DEL GOBIERNO DE EJEMPLO LA CANTIDAD  DE $4,000.00 INCLUYE I.V.A. CORRESPONDIENTE A LA ESTIMACIÓN No.  02 (DOS) DEL CONTRATO EJ-OBRA-LPN-026-2026  LUMINARIAS EN LAS COLONIAS 10-013 LA EJEMPLAR AMPL., 10-044 COLINAS DE PRUEBA, 10-069 EMANCIPACIÓN (U HAB), 10-261 TARANGO UH II; 10-110 LA PERA (U HAB), LÁMPARAS SOLARES, 10-044 COLINAS DE PRUEBA, MEJORAN LA COLONIA 10-050 CRISTO REY";

describe("readDescriptionHints", () => {
  it("lee fechas con diagonales y los dos periodos por su etiqueta", () => {
    expect(readDescriptionHints(SLASHED_DATES)).toEqual({
      estimateNumber: "1",
      estimatePeriod: { from: "2026-10-28", to: "2026-11-15" },
      contractPeriod: { from: "2026-10-28", to: "2026-12-31" },
      contractNumber: "EJ-OBRA-IR-1-033-2026",
      worksDescription: "BANQUETAS",
      workFronts: [],
    });
  });

  it.each([
    [ABBREVIATED_MONTHS, "MERCADOS"],
    [SHORT_ESTIMATE_ONLY_CONTRACT_PERIOD, "PAVIMENTO DEL KM 0+000 AL KM 0+370"],
    [
      "ESTIMACIÓN NO. 03 DEL CONTRATO EJ-OBRA-051-2026 CON RELACIÓN A LA “REHABILITACIÓN DEL PASO “EL EJEMPLO”, ALCALDÍA DE PRUEBA.” CON UN PERIODO CONTRACTUAL DEL 26 DE AGOSTO DE 2026 AL 09 DE OCTUBRE DE 2026.",
      "REHABILITACIÓN DEL PASO “EL EJEMPLO”, ALCALDÍA DE PRUEBA",
    ],
    [
      'ESTIMACION 3 DE LA OBRA: "CAMINO DE EJEMPLO" EN EL MUNICIPIO DE PRUEBA, BAJO EL CONTRATO NO. EJ-OBRA-016-2026',
      'CAMINO DE EJEMPLO" EN EL MUNICIPIO DE PRUEBA',
    ],
  ])("lee la obra que sigue a «relativo a», «referente a» o «con relación a»: %#", (description, works) => {
    expect(readDescriptionHints(description).worksDescription).toBe(works);
  });

  it("lee un número de contrato con un espacio después de un guion, sin el espacio", () => {
    const hints = readDescriptionHints("PAGO DE LA EST. 03 DEL CONTRATO MUN-DOP- FONDO-024-2026 RELATIVO A \"OBRA\"");

    expect(hints.contractNumber).toBe("MUN-DOP-FONDO-024-2026");
  });

  it("no inventa la obra si la descripción no la presenta", () => {
    expect(readDescriptionHints(LONG_DATES_CONTRACT_FIRST).worksDescription).toBeNull();
  });

  it("lee meses abreviados con año de dos dígitos e ignora el periodo del convenio", () => {
    expect(readDescriptionHints(ABBREVIATED_MONTHS)).toMatchObject({
      estimateNumber: "2",
      estimatePeriod: { from: "2026-11-01", to: "2026-11-30" },
      contractPeriod: { from: "2026-10-05", to: "2026-12-25" },
      contractNumber: "EJ-OBRA-LPN-019-2026",
    });
  });

  it("lee fechas con el mes en letra aunque el contrato venga primero y falte un año", () => {
    expect(readDescriptionHints(LONG_DATES_CONTRACT_FIRST)).toMatchObject({
      estimateNumber: "2",
      estimatePeriod: { from: "2026-11-16", to: "2026-11-30" },
      contractPeriod: { from: "2026-11-01", to: "2026-12-31" },
      contractNumber: "EJ-OBRA-AD-047-2026",
    });
  });

  it("lee un número de estimación con el prefijo de la dependencia", () => {
    const hints = readDescriptionHints("POR LA ESTIMACIÓN NO. ED-07  ORDINARIA CORRESPONDIENTE AL CONTRATO EJ-OBRA-048-26");

    expect(hints.estimateNumber).toBe("ED-07");
  });

  it("lee «ESTIM.» y «DEL 2026», sin confundir kilómetros con fechas", () => {
    expect(readDescriptionHints(SHORT_ESTIMATE_ONLY_CONTRACT_PERIOD)).toMatchObject({
      estimateNumber: "1",
      estimatePeriod: null,
      contractPeriod: { from: "2026-10-29", to: "2026-12-18" },
      contractNumber: "MUN-DOP-034-2026",
    });
  });

  it("toma el periodo de ejecución como el de la estimación, aun con saltos de línea", () => {
    expect(readDescriptionHints(EXECUTION_PERIOD_WITH_LINE_BREAKS)).toEqual({
      estimateNumber: "1",
      estimatePeriod: { from: "2026-08-12", to: "2026-08-31" },
      contractPeriod: null,
      contractNumber: null,
      worksDescription: null,
      workFronts: [],
    });
  });

  it("lista una vez cada lugar de la obra con su nombre, posible frente facturado", () => {
    expect(readDescriptionHints(WORK_FRONTS).workFronts).toEqual([
      "10-013 LA EJEMPLAR AMPL",
      "10-044 COLINAS DE PRUEBA",
      "10-069 EMANCIPACIÓN (U HAB)",
      "10-261 TARANGO UH II",
      "10-110 LA PERA (U HAB)",
      "10-050 CRISTO REY",
    ]);
  });

  it("toma de un periodo en diciembre a enero el año anterior para el inicio", () => {
    expect(
      readDescriptionHints("PERIODO DE ESTIMACIÓN DEL 16 DE DICIEMBRE AL 15 DE ENERO DE 2027").estimatePeriod,
    ).toEqual({ from: "2026-12-16", to: "2027-01-15" });
  });

  it("descarta periodos imposibles o al revés y la estimación cero", () => {
    expect(
      readDescriptionHints(
        "ESTIMACIÓN No. 0. PERIODO DE ESTIMACIÓN DEL 31/02/2026 AL 10/03/2026. PERIODO DE CONTRATO DEL 30/12/2026 AL 01/01/2026. PERIODO DE ESTIMACIÓN DEL 16 DE MARZO AL 30 DE MARZO",
      ),
    ).toEqual(NO_HINTS);
  });

  it("no encuentra nada en una descripción sin esos datos", () => {
    expect(readDescriptionHints("SERVICIOS DE CONSULTORÍA. PERIODO DEL 01/01/2026 AL 31/01/2026")).toEqual(NO_HINTS);
  });
});
