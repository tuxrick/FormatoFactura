// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { Invoice } from "../domain/invoice";
import {
  buildCfdiXml,
  DEFAULT_INVOICE,
  DEFAULT_STAMP,
  type CfdiXmlOptions,
} from "../testing/cfdi-fixtures";
import { XmlCfdiReader } from "./xml-cfdi-reader";

const reader = new XmlCfdiReader();

function readInvoice(options: CfdiXmlOptions = {}): Invoice {
  const result = reader.read(buildCfdiXml(options));
  if (!result.ok) throw new Error(`No se pudo leer el CFDI: ${result.reason}`);
  return result.invoice;
}

function readReason(xml: string) {
  const result = reader.read(xml);
  return result.ok ? null : result.reason;
}

describe("XmlCfdiReader", () => {
  describe("una factura de estimación con retenciones locales", () => {
    it("lee todos los datos de la factura", () => {
      expect(readInvoice()).toEqual(DEFAULT_INVOICE);
    });

    it("convierte los importes a centavos", () => {
      const invoice = readInvoice({ subtotal: "1425602.86", total: "1603803.22" });

      expect(invoice.subtotal).toBe(142560286);
      expect(invoice.total).toBe(160380322);
    });

    it("decodifica las comillas y saltos de línea de la descripción", () => {
      const invoice = readInvoice({
        concepts: `<cfdi:Conceptos><cfdi:Concepto ClaveProdServ="72141104" Cantidad="1" ClaveUnidad="E48" Descripcion="POR LA ESTIMACIÓN 01&#xA;DE LA OBRA &quot;CARRILES&quot;" ValorUnitario="10.00" Importe="10.00" /></cfdi:Conceptos>`,
      });

      expect(invoice.concepts[0].description).toBe('POR LA ESTIMACIÓN 01\nDE LA OBRA "CARRILES"');
    });

    it("lee varios conceptos en orden", () => {
      const concept = (description: string) =>
        `<cfdi:Concepto ClaveProdServ="72141104" Cantidad="2" ClaveUnidad="E48" Descripcion="${description}" ValorUnitario="5.00" Importe="10.00" />`;
      const invoice = readInvoice({
        concepts: `<cfdi:Conceptos>${concept("PRIMERO")}${concept("SEGUNDO")}</cfdi:Conceptos>`,
      });

      expect(invoice.concepts.map((item) => item.description)).toEqual(["PRIMERO", "SEGUNDO"]);
      expect(invoice.concepts[1]).toMatchObject({ quantity: "2", unitPrice: 500, amount: 1000 });
    });
  });

  describe("variaciones entre sistemas de facturación", () => {
    it("redondea al centavo los importes con seis decimales", () => {
      const invoice = readInvoice({
        concepts: `<cfdi:Conceptos><cfdi:Concepto ClaveProdServ="72141104" Cantidad="1" ClaveUnidad="E48" Descripcion="ESTIMACIÓN" ValorUnitario="1643579.818966" Importe="1643579.818966" /></cfdi:Conceptos>`,
      });

      expect(invoice.concepts[0].amount).toBe(164357982);
    });

    it("lee el descuento del comprobante, y cero cuando no lo trae", () => {
      expect(readInvoice({ discount: "50274.31" }).discount).toBe(5027431);
      expect(readInvoice().discount).toBe(0);
    });

    it("lee una factura sin retenciones locales", () => {
      const invoice = readInvoice({ localTaxes: "", total: "1160000.00" });

      expect(invoice.localWithholdings).toEqual([]);
      expect(invoice.total).toBe(116000000);
    });

    it("lee una sola retención local", () => {
      const invoice = readInvoice({
        localTaxes: `<implocal:ImpuestosLocales version="1.0" TotaldeRetenciones="9617.96" TotaldeTraslados="0.00"><implocal:RetencionesLocales ImpLocRetenido="2% SUPERVISIÓN" TasadeRetencion="2.00" Importe="9617.96" /></implocal:ImpuestosLocales>`,
      });

      expect(invoice.localWithholdings).toEqual([
        { name: "2% SUPERVISIÓN", ratePercent: 2, amount: 961796 },
      ]);
    });

    it("lee una factura sin impuestos trasladados", () => {
      expect(readInvoice({ taxes: "" }).transferredTaxes).toEqual([]);
    });

    it("pone el folio fiscal en minúsculas aunque venga en mayúsculas", () => {
      const invoice = readInvoice({
        stamp: DEFAULT_STAMP.replace(
          "11111111-2222-3333-4444-555555555555",
          "4F70F07D-5C7A-4B08-BDB5-E7347F89E9E0",
        ),
      });

      expect(invoice.uuid).toBe("4f70f07d-5c7a-4b08-bdb5-e7347f89e9e0");
      expect(invoice.stamp.originalChain).toContain("|4F70F07D-5C7A-4B08-BDB5-E7347F89E9E0|");
    });

    it("incluye la leyenda del timbre en la cadena original cuando existe", () => {
      const invoice = readInvoice({
        stamp: DEFAULT_STAMP.replace('RfcProvCertif="PAC010101AAA"', 'RfcProvCertif="PAC010101AAA" Leyenda="LEYENDA"'),
      });

      expect(invoice.stamp.originalChain).toBe(
        "||1.1|11111111-2222-3333-4444-555555555555|2026-12-02T10:15:00|PAC010101AAA|LEYENDA|SELLO-CFD-FICTICIO|00001000000700000002||",
      );
    });

    it("no depende del prefijo que el emisor dé a los espacios de nombres", () => {
      const xml = buildCfdiXml()
        .replaceAll("cfdi:", "factura:")
        .replace("xmlns:cfdi=", "xmlns:factura=");

      expect(reader.read(xml)).toEqual({ ok: true, invoice: DEFAULT_INVOICE });
    });

    it("acepta una factura sin serie, folio, forma ni método de pago", () => {
      const invoice = readInvoice({
        series: null,
        folio: null,
        paymentForm: null,
        paymentMethod: null,
      });

      expect(invoice).toMatchObject({
        series: null,
        folio: null,
        paymentForm: null,
        paymentMethod: null,
      });
    });
  });

  describe("una nota de crédito", () => {
    it("la identifica y lee las facturas con las que se relaciona", () => {
      const invoice = readInvoice({
        voucherType: "E",
        beforeIssuer: `<cfdi:CfdiRelacionados TipoRelacion="01"><cfdi:CfdiRelacionado UUID="AAAAAAAA-BBBB-CCCC-DDDD-EEEEEEEEEEEE" /><cfdi:CfdiRelacionado UUID="99999999-8888-7777-6666-555555555555" /></cfdi:CfdiRelacionados>`,
      });

      expect(invoice.kind).toBe("credit-note");
      expect(invoice.relatedUuids).toEqual([
        "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
        "99999999-8888-7777-6666-555555555555",
      ]);
    });
  });

  describe("documentos que no se pueden leer", () => {
    it.each([
      ["un texto que no es XML", "esto no es una factura"],
      ["un XML mal cerrado", "<cfdi:Comprobante><cfdi:Emisor></cfdi:Comprobante>"],
      ["un documento vacío", ""],
      [
        "un XML con DOCTYPE",
        `<!DOCTYPE foo [<!ENTITY x "y">]>${buildCfdiXml()}`,
      ],
    ])("rechaza %s como XML mal formado", (_label, xml) => {
      expect(readReason(xml)).toBe("malformed-xml");
    });

    it("rechaza un XML que no es un CFDI", () => {
      expect(readReason("<nomina><empleado nombre='x' /></nomina>")).toBe("not-cfdi");
    });

    it("rechaza un CFDI de la versión 3.3", () => {
      expect(readReason(buildCfdiXml({ version: "3.3" }))).toBe("unsupported-version");
    });

    it.each([
      ["de pago", "P"],
      ["de nómina", "N"],
      ["de traslado", "T"],
    ])("rechaza un comprobante %s", (_label, voucherType) => {
      expect(readReason(buildCfdiXml({ voucherType }))).toBe("unsupported-kind");
    });

    it("rechaza un CFDI sin timbre fiscal", () => {
      expect(readReason(buildCfdiXml({ stamp: "" }))).toBe("not-stamped");
    });

    it.each([
      ["sin emisor", { issuer: "" }],
      ["sin receptor", { recipient: "" }],
      ["sin conceptos", { concepts: "" }],
      ["con la lista de conceptos vacía", { concepts: "<cfdi:Conceptos />" }],
      ["con un subtotal que no es un importe", { subtotal: "mil pesos" }],
      ["con el total vacío", { total: "" }],
      [
        "con un emisor sin RFC",
        { issuer: `<cfdi:Emisor Nombre="CONSTRUCTORA EJEMPLO" RegimenFiscal="601" />` },
      ],
      [
        "con una tasa de impuesto que no es un número",
        {
          taxes: `<cfdi:Impuestos><cfdi:Traslados><cfdi:Traslado Base="1.00" Impuesto="002" TasaOCuota="dieciséis" Importe="0.16" /></cfdi:Traslados></cfdi:Impuestos>`,
        },
      ],
      [
        "con una retención local sin importe",
        {
          localTaxes: `<implocal:ImpuestosLocales><implocal:RetencionesLocales ImpLocRetenido="2% SICV" TasadeRetencion="2.00" /></implocal:ImpuestosLocales>`,
        },
      ],
    ] satisfies [string, CfdiXmlOptions][])("rechaza un CFDI %s como incompleto", (_label, options) => {
      expect(readReason(buildCfdiXml(options))).toBe("incomplete");
    });
  });
});
