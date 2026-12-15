import { describe, expect, it } from "vitest";
import {
  SAMPLE_AGENCY,
  SAMPLE_COMPANY,
  SAMPLE_CONTRACT,
  SAMPLE_REQUEST,
} from "../testing/catalog-fixtures";
import { SAMPLE_BREAKDOWN, SAMPLE_INVOICE } from "../testing/invoice-fixtures";
import {
  composeFormattedInvoice,
  satVerificationUrl,
  type FormattingInput,
} from "./formatted-invoice";

const INPUT: FormattingInput = {
  invoice: SAMPLE_INVOICE,
  breakdown: SAMPLE_BREAKDOWN,
  request: SAMPLE_REQUEST,
  company: SAMPLE_COMPANY,
  agency: SAMPLE_AGENCY,
  contract: SAMPLE_CONTRACT,
};

function compose(overrides: Partial<FormattingInput> = {}) {
  return composeFormattedInvoice({ ...INPUT, ...overrides });
}

describe("composeFormattedInvoice", () => {
  describe("encabezado y partes", () => {
    it("no reporta faltantes cuando el catálogo está completo", () => {
      expect(compose().missing).toEqual([]);
    });

    it("usa el diseño de la empresa emisora", () => {
      expect(compose().design).toBe(SAMPLE_COMPANY.design);
    });

    it("titula la factura con su serie y folio", () => {
      expect(compose()).toMatchObject({ title: "FACTURA", seriesFolio: "FAC 101" });
    });

    it("deja la serie y folio vacíos cuando el CFDI no los tiene", () => {
      const document = compose({ invoice: { ...SAMPLE_INVOICE, series: null, folio: null } });
      expect(document.seriesFolio).toBe("");
    });

    it("muestra al emisor con su domicilio y régimen fiscal descrito", () => {
      expect(compose().issuer).toEqual({
        name: "CONSTRUCTORA EJEMPLO",
        rfc: "CEJ010101AAA",
        lines: [SAMPLE_COMPANY.address, "RÉGIMEN FISCAL: 601 - General de Ley Personas Morales"],
      });
    });

    it("muestra al receptor con el nombre de la dependencia, no solo el del CFDI", () => {
      expect(compose().recipient).toEqual({
        name: "GOBIERNO DE EJEMPLO / DIRECCIÓN DE OBRAS",
        rfc: "GEJ020202BBB",
        lines: [SAMPLE_AGENCY.address, "RÉGIMEN FISCAL: 603 - Personas Morales con Fines no Lucrativos"],
      });
    });

    it("lista los datos fiscales con el folio fiscal en mayúsculas", () => {
      expect(compose().fiscalDetails).toEqual([
        { label: "FOLIO FISCAL", value: "11111111-2222-3333-4444-555555555555" },
        { label: "FECHA DE EMISIÓN", value: "2026-12-02 10:00:00" },
        { label: "FECHA DE CERTIFICACIÓN", value: "2026-12-02 10:15:00" },
        { label: "LUGAR DE EXPEDICIÓN", value: "11000" },
        { label: "CERTIFICADO DEL EMISOR", value: "00001000000700000001" },
        { label: "CERTIFICADO DEL SAT", value: "00001000000700000002" },
        { label: "RFC PROV. DE CERTIFICACIÓN", value: "PAC010101AAA" },
        { label: "USO CFDI", value: "I01 - Construcciones" },
      ]);
    });
  });

  describe("descripción de una estimación", () => {
    it("redacta el recibo con el total facturado en número y letra", () => {
      expect(compose().description.paragraphs).toEqual([
        "RECIBÍ DEL GOBIERNO DE EJEMPLO, DIRECCIÓN DE OBRAS LA CANTIDAD DE $1,160,000.00 " +
          "(UN MILLÓN CIENTO SESENTA MIL PESOS 00/100 M.N.) INCLUYE I.V.A., POR CONCEPTO DE PAGO " +
          "DE LA ESTIMACIÓN No. 01 (UNO) DEL CONTRATO No. EJ-OBRA-001-2026.",
        "REHABILITACIÓN DE BANQUETAS EN DIVERSAS COLONIAS.",
      ]);
    });

    it("cierra el recibo sin coma suelta mientras no hay estimación ni contrato", () => {
      const document = compose({
        request: { ...SAMPLE_REQUEST, estimate: null },
        contract: { ...SAMPLE_CONTRACT, number: null },
      });
      expect(document.description.paragraphs[0]).toMatch(/M\.N\.\) INCLUYE I\.V\.A\.$/);
    });

    it("no dice que incluye I.V.A. cuando la factura no lo traslada", () => {
      const document = compose({ invoice: { ...SAMPLE_INVOICE, transferredTaxes: [] } });
      expect(document.description.paragraphs[0]).not.toContain("I.V.A.");
    });

    it("detalla periodos, frente facturado e importe contratado", () => {
      expect(compose().description.details).toEqual([
        {
          label: "PERIODO DE LA ESTIMACIÓN",
          value: "DEL 01 DE NOVIEMBRE DE 2026 AL 15 DE NOVIEMBRE DE 2026",
        },
        {
          label: "PERIODO DEL CONTRATO",
          value: "DEL 01 DE NOVIEMBRE DE 2026 AL 31 DE DICIEMBRE DE 2026",
        },
        { label: "FRENTE FACTURADO", value: "FRENTE 01 COLONIA CENTRO" },
        { label: "IMPORTE CONTRATADO CON I.V.A.", value: "$10,000,000.00" },
      ]);
    });

    it("omite el periodo de la estimación cuando la solicitud no lo trae", () => {
      const document = compose({
        request: { ...SAMPLE_REQUEST, estimate: { number: "1", period: null } },
      });

      expect(document.description.details[0].label).toBe("PERIODO DEL CONTRATO");
      expect(document.description.paragraphs[0]).toContain("ESTIMACIÓN No. 01 (UNO)");
      const prefixed = compose({ request: { ...SAMPLE_REQUEST, estimate: { number: "ED-07", period: null } } });
      expect(prefixed.description.paragraphs[0]).toContain("ESTIMACIÓN No. ED-07 DEL CONTRATO");
    });

    it("omite lo que la solicitud y el contrato no traen", () => {
      const document = compose({
        request: { ...SAMPLE_REQUEST, estimate: null, billedFront: null },
        contract: { ...SAMPLE_CONTRACT, contractedAmount: null },
      });

      expect(document.description.details.map((detail) => detail.label)).toEqual(["PERIODO DEL CONTRATO"]);
      expect(document.description.paragraphs[0]).not.toContain("ESTIMACIÓN");
    });

    it("omite el periodo y la obra de un contrato que aún no los tiene", () => {
      const document = compose({
        request: { ...SAMPLE_REQUEST, estimate: null, billedFront: null },
        contract: { ...SAMPLE_CONTRACT, contractedAmount: null, period: null, worksDescription: "" },
      });

      expect(document.description.details).toEqual([]);
      expect(document.description.paragraphs).toHaveLength(1);
    });
  });

  describe("nota de crédito", () => {
    const creditNote = {
      ...SAMPLE_INVOICE,
      kind: "credit-note" as const,
      relatedUuids: ["aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"],
    };

    it("se titula nota de crédito y usa la descripción del CFDI", () => {
      const document = compose({ invoice: creditNote, request: { ...SAMPLE_REQUEST, estimate: null } });

      expect(document.title).toBe("NOTA DE CRÉDITO");
      expect(document.description).toEqual({
        paragraphs: ["PAGO DE LA ESTIMACIÓN No. 01"],
        details: [
          { label: "CONTRATO", value: "EJ-OBRA-001-2026" },
          { label: "CFDI RELACIONADO", value: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" },
        ],
      });
      expect(document.paymentDetails[0]).toEqual({ label: "TIPO DE COMPROBANTE", value: "E - Egreso" });
      expect(document.estimate[0][0]).toEqual({ label: "IMPORTE", amount: "$1,000,000.00" });
    });
  });

  describe("desglose de la estimación", () => {
    it("separa cargos, deducciones y totales", () => {
      expect(compose().estimate).toEqual([
        [
          { label: "IMPORTE DE LA ESTIMACIÓN", amount: "$1,000,000.00" },
          { label: "16% I.V.A.", amount: "$160,000.00" },
          { label: "SUBTOTAL", amount: "$1,160,000.00" },
        ],
        [
          { label: "2.0% SICV COP", amount: "$20,000.00" },
          { label: "1.5% SRCOP-DF", amount: "$15,000.00" },
          { label: "TOTAL DEDUCCIONES", amount: "$35,000.00" },
        ],
        [
          { label: "TOTAL FACTURADO", amount: "$1,160,000.00" },
          { label: "TOTAL DEDUCCIONES", amount: "$35,000.00" },
          { label: "IMPORTE LÍQUIDO", amount: "$1,125,000.00" },
        ],
      ]);
    });

    it("nombra por su clave los impuestos que no son IVA", () => {
      const ieps = [{ tax: "003", ratePercent: 8, base: 100, amount: 8 }];
      const document = compose({
        invoice: { ...SAMPLE_INVOICE, transferredTaxes: ieps },
        breakdown: { ...SAMPLE_BREAKDOWN, estimateTaxes: ieps },
      });
      expect(document.estimate[0][1].label).toBe("IEPS 8%");
      expect(document.cfdiSummary[1].label).toBe("TRASLADO IEPS TASA 0.080000");
    });

    it("desglosa la amortización del anticipo entre el subtotal de la estimación y las deducciones", () => {
      const document = compose({
        breakdown: {
          ...SAMPLE_BREAKDOWN,
          advanceAmortization: {
            amount: 30000000,
            taxes: [{ tax: "002", ratePercent: 16, base: 30000000, amount: 4800000 }],
            total: 34800000,
          },
          invoicedTotal: 81200000,
          netAmount: 77700000,
        },
      });

      expect(document.estimate[1]).toEqual([
        { label: "AMORTIZACIÓN DE ANTICIPO", amount: "$300,000.00" },
        { label: "16% I.V.A.", amount: "$48,000.00" },
        { label: "SUBTOTAL", amount: "$348,000.00" },
      ]);
      expect(document.estimate[0][2]).toEqual({ label: "SUBTOTAL", amount: "$1,160,000.00" });
      expect(document.estimate[3][0]).toEqual({ label: "TOTAL FACTURADO", amount: "$812,000.00" });
      expect(document.description.paragraphs[0]).toContain("LA CANTIDAD DE $812,000.00");
    });

    it("omite la sección de deducciones cuando no hay ninguna", () => {
      const document = compose({
        breakdown: { ...SAMPLE_BREAKDOWN, deductions: [], totalDeductions: 0, netAmount: 116000000 },
      });
      expect(document.estimate).toHaveLength(2);
    });

    it("lista la sanción en cero cuando la dependencia siempre la pide", () => {
      const document = compose({
        agency: { ...SAMPLE_AGENCY, sanctionLabel: "0.2% SANCIÓN POR ENTREGA EXTEMPORÁNEA" },
      });

      expect(document.estimate[1]).toContainEqual({
        label: "0.2% SANCIÓN POR ENTREGA EXTEMPORÁNEA",
        amount: "$0.00",
      });
      expect(document.warnings).toEqual([]);
    });

    it("descuenta la sanción del importe líquido y avisa que no está en el CFDI", () => {
      const document = compose({ request: { ...SAMPLE_REQUEST, sanctionAmount: 100000 } });

      expect(document.estimate[1]).toContainEqual({ label: "SANCIÓN", amount: "$1,000.00" });
      expect(document.estimate[2]).toEqual([
        { label: "TOTAL FACTURADO", amount: "$1,160,000.00" },
        { label: "TOTAL DEDUCCIONES", amount: "$36,000.00" },
        { label: "IMPORTE LÍQUIDO", amount: "$1,124,000.00" },
      ]);
      expect(document.warnings).toEqual([
        "La sanción de $1,000.00 no está en el CFDI: el importe líquido ($1,124,000.00) es menor que su total.",
      ]);
    });

    it("avisa cuando el líquido calculado no coincide con el total del CFDI", () => {
      const document = compose({ breakdown: { ...SAMPLE_BREAKDOWN, matchesInvoiceTotal: false } });
      expect(document.warnings).toEqual([
        "El importe líquido calculado ($1,125,000.00) no coincide con el total del CFDI ($1,125,000.00).",
      ]);
    });
  });

  describe("datos bancarios", () => {
    it("lista banco, cuenta, CLABE, sucursal y plaza", () => {
      expect(compose().bankLines).toEqual([
        "BANCO: BANCO EJEMPLO",
        "CUENTA: 0123456789",
        "CLABE INTERBANCARIA: 000000000000000001",
        "CLAVE DE SUCURSAL: 0001  PLAZA: 01 CIUDAD DE MÉXICO",
      ]);
    });

    it("omite lo que la cuenta no tiene", () => {
      const company = {
        ...SAMPLE_COMPANY,
        bankAccount: {
          bank: "BANCO EJEMPLO",
          clabe: "000000000000000001",
          account: null,
          branch: null,
          plaza: null,
        },
      };
      expect(compose({ company }).bankLines).toEqual([
        "BANCO: BANCO EJEMPLO",
        "CLABE INTERBANCARIA: 000000000000000001",
      ]);
    });
  });

  describe("clave presupuestal", () => {
    it("no la muestra cuando la dependencia no la pide", () => {
      expect(compose().budgetKey).toBeNull();
    });

    it("la muestra con las columnas de la dependencia", () => {
      const document = compose({
        agency: { ...SAMPLE_AGENCY, budgetKeyColumns: ["AÑO", "PTDA"] },
        request: { ...SAMPLE_REQUEST, budgetKey: [["6", "6151"]] },
      });
      expect(document.budgetKey).toEqual({ columns: ["AÑO", "PTDA"], rows: [["6", "6151"]] });
    });
  });

  describe("bloque fiscal", () => {
    it("resume los importes del CFDI tal como se certificaron", () => {
      expect(compose().cfdiSummary).toEqual([
        { label: "SUBTOTAL", amount: "$1,000,000.00" },
        { label: "TRASLADO IVA TASA 0.160000", amount: "$160,000.00" },
        { label: "2.0% SICV COP", amount: "$20,000.00" },
        { label: "1.5% SRCOP-DF", amount: "$15,000.00" },
        { label: "TOTAL", amount: "$1,125,000.00" },
      ]);
    });

    it("escribe con letra el total del CFDI", () => {
      expect(compose().amountInWords).toBe("UN MILLÓN CIENTO VEINTICINCO MIL PESOS 00/100 M.N.");
    });

    it("describe la forma y el método de pago", () => {
      expect(compose().paymentDetails).toEqual([
        { label: "TIPO DE COMPROBANTE", value: "I - Ingreso" },
        { label: "FORMA DE PAGO", value: "03 - Transferencia electrónica de fondos" },
        { label: "MÉTODO DE PAGO", value: "PUE - Pago en una sola exhibición" },
        { label: "MONEDA", value: "MXN - Peso Mexicano" },
        { label: "VERSIÓN", value: "4.0" },
      ]);
    });

    it("omite la forma y el método de pago cuando el CFDI no los trae", () => {
      const document = compose({
        invoice: { ...SAMPLE_INVOICE, paymentForm: null, paymentMethod: null },
      });
      expect(document.paymentDetails.map((detail) => detail.label)).toEqual([
        "TIPO DE COMPROBANTE",
        "MONEDA",
        "VERSIÓN",
      ]);
    });

    it("conserva los sellos y la cadena original", () => {
      expect(compose().seals).toEqual({
        cfdi: SAMPLE_INVOICE.stamp.cfdiSeal,
        sat: SAMPLE_INVOICE.stamp.satSeal,
        originalChain: SAMPLE_INVOICE.stamp.originalChain,
      });
    });

    it("codifica en el QR la dirección de verificación del SAT", () => {
      expect(compose().qrContent).toBe(satVerificationUrl(SAMPLE_INVOICE));
    });
  });

  describe("firmas", () => {
    it("pone primero al contratista y después a la dependencia", () => {
      expect(compose().signatures).toEqual([
        {
          heading: "CONTRATISTA",
          name: "C. PERSONA DE EJEMPLO",
          lines: ["APODERADO LEGAL", "CONSTRUCTORA EJEMPLO, S.A. DE C.V."],
        },
        ...SAMPLE_AGENCY.signatures,
      ]);
    });

    it("usa las firmas del contrato cuando tiene las suyas", () => {
      const own = [{ heading: "REVISÓ", name: "ARQ. RESIDENTE", lines: ["RESIDENTE DE OBRA"] }];
      const document = compose({ contract: { ...SAMPLE_CONTRACT, signatures: own } });
      expect(document.signatures.slice(1)).toEqual(own);
    });
  });
});

describe("datos que faltan en el catálogo", () => {
  const incomplete = {
    company: { ...SAMPLE_COMPANY, address: null, bankAccount: null, legalRepresentative: null },
    agency: { ...SAMPLE_AGENCY, address: null },
    contract: { ...SAMPLE_CONTRACT, number: null },
  };

  it("no imprime nada en su lugar y lista lo que falta", () => {
    const document = compose(incomplete);

    expect(document.missing).toEqual([
      "issuer.address",
      "issuer.bank",
      "issuer.clabe",
      "issuer.representative",
      "recipient.address",
      "contract.number",
    ]);
    expect(document.issuer.lines).toEqual(["RÉGIMEN FISCAL: 601 - General de Ley Personas Morales"]);
    expect(document.recipient.lines).toEqual([
      "RÉGIMEN FISCAL: 603 - Personas Morales con Fines no Lucrativos",
    ]);
    expect(document.bankLines).toEqual([]);
    expect(document.description.paragraphs[0]).toMatch(/ESTIMACIÓN No\. 01 \(UNO\)\.$/);
    expect(document.signatures[0]).toEqual({
      heading: "CONTRATISTA",
      name: "",
      lines: ["REPRESENTANTE LEGAL", "CONSTRUCTORA EJEMPLO, S.A. DE C.V."],
    });
  });

  it("completa lo que falta con lo que capturó el usuario", () => {
    const document = compose({
      ...incomplete,
      request: {
        ...SAMPLE_REQUEST,
        supplements: {
          "issuer.address": "CALLE CAPTURADA 1",
          "issuer.bank": "BANCO CAPTURADO",
          "issuer.clabe": "012180000000000001",
          "issuer.representative": "C. REPRESENTANTE CAPTURADO",
          "recipient.address": "AVENIDA CAPTURADA 2",
          "contract.number": "CONTRATO-CAPTURADO",
        },
      },
    });

    expect(document.missing).toEqual([]);
    expect(document.issuer.lines[0]).toBe("CALLE CAPTURADA 1");
    expect(document.recipient.lines[0]).toBe("AVENIDA CAPTURADA 2");
    expect(document.bankLines).toEqual([
      "BANCO: BANCO CAPTURADO",
      "CLABE INTERBANCARIA: 012180000000000001",
    ]);
    expect(document.description.paragraphs[0]).toContain("DEL CONTRATO No. CONTRATO-CAPTURADO.");
    expect(document.signatures[0].name).toBe("C. REPRESENTANTE CAPTURADO");
  });

  it("prefiere el catálogo y descarta lo capturado vacío", () => {
    const document = compose({
      contract: { ...SAMPLE_CONTRACT, number: null },
      request: {
        ...SAMPLE_REQUEST,
        supplements: { "issuer.address": "OTRA CALLE", "contract.number": "   " },
      },
    });

    expect(document.issuer.lines[0]).toBe(SAMPLE_COMPANY.address);
    expect(document.missing).toEqual(["contract.number"]);
  });

  it("omite el contrato de una nota de crédito cuando falta su número", () => {
    const document = compose({
      invoice: { ...SAMPLE_INVOICE, kind: "credit-note" },
      request: { ...SAMPLE_REQUEST, estimate: null },
      contract: { ...SAMPLE_CONTRACT, number: null },
    });

    expect(document.description.details).toEqual([]);
  });
});

describe("satVerificationUrl", () => {
  it("arma la dirección con folio, RFCs, total y los últimos 8 caracteres del sello", () => {
    expect(satVerificationUrl(SAMPLE_INVOICE)).toBe(
      "https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx" +
        "?id=11111111-2222-3333-4444-555555555555&re=CEJ010101AAA&rr=GEJ020202BBB&tt=1125000.00&fe=ABCDEFGH",
    );
  });
});
