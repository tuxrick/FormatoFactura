import type { Invoice } from "../domain/invoice";

/**
 * Builds the XML of a made-up CFDI 4.0 for tests. Its shape mirrors the
 * estimate invoices construction companies issue to government agencies; the
 * names, RFCs and seals are fictitious.
 */
export interface CfdiXmlOptions {
  version?: string;
  voucherType?: string;
  series?: string | null;
  folio?: string | null;
  paymentForm?: string | null;
  paymentMethod?: string | null;
  subtotal?: string;
  /** The voucher's discount; left out when absent. */
  discount?: string;
  total?: string;
  /** Raw XML placed before the issuer, e.g. related invoices. */
  beforeIssuer?: string;
  issuer?: string;
  recipient?: string;
  concepts?: string;
  taxes?: string;
  /** Raw XML of local taxes inside the complement; empty for none. */
  localTaxes?: string;
  stamp?: string;
  /** Extra attributes for the root element. */
  rootAttributes?: string;
}

export const DEFAULT_LOCAL_TAXES = `
    <implocal:ImpuestosLocales version="1.0" TotaldeRetenciones="35000.00" TotaldeTraslados="0.00">
      <implocal:RetencionesLocales ImpLocRetenido="(SICV-COP) 2%" TasadeRetencion="2.00" Importe="20000.00" />
      <implocal:RetencionesLocales ImpLocRetenido="(SRCOP-DF) 1.5 %" TasadeRetencion="1.50" Importe="15000.00" />
    </implocal:ImpuestosLocales>`;

export const DEFAULT_STAMP = `
    <tfd:TimbreFiscalDigital xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital" Version="1.1" RfcProvCertif="PAC010101AAA" UUID="11111111-2222-3333-4444-555555555555" FechaTimbrado="2026-12-02T10:15:00" SelloCFD="SELLO-CFD-FICTICIO" NoCertificadoSAT="00001000000700000002" SelloSAT="SELLO-SAT-FICTICIO" />`;

const DEFAULT_ISSUER = `<cfdi:Emisor Rfc="CEJ010101AAA" Nombre="CONSTRUCTORA EJEMPLO" RegimenFiscal="601" />`;

const DEFAULT_RECIPIENT = `<cfdi:Receptor Rfc="GEJ020202BBB" Nombre="GOBIERNO DE EJEMPLO" DomicilioFiscalReceptor="06000" RegimenFiscalReceptor="603" UsoCFDI="I01" />`;

const DEFAULT_CONCEPTS = `
  <cfdi:Conceptos>
    <cfdi:Concepto ClaveProdServ="72141104" Cantidad="1" ClaveUnidad="E48" Descripcion="PAGO DE LA ESTIMACIÓN No. 01 (UNO) DEL CONTRATO EJ-OBRA-001-2026 RELATIVO A &quot;REHABILITACIÓN DE BANQUETAS&quot;" ValorUnitario="1000000.00" Importe="1000000.00" ObjetoImp="02">
      <cfdi:Impuestos>
        <cfdi:Traslados>
          <cfdi:Traslado Base="1000000.00" Impuesto="002" TipoFactor="Tasa" TasaOCuota="0.160000" Importe="160000.000000" />
        </cfdi:Traslados>
      </cfdi:Impuestos>
    </cfdi:Concepto>
  </cfdi:Conceptos>`;

const DEFAULT_TAXES = `
  <cfdi:Impuestos TotalImpuestosTrasladados="160000.00">
    <cfdi:Traslados>
      <cfdi:Traslado Base="1000000.00" Impuesto="002" TipoFactor="Tasa" TasaOCuota="0.160000" Importe="160000.00" />
    </cfdi:Traslados>
  </cfdi:Impuestos>`;

function attribute(name: string, value: string | null | undefined, fallback: string): string {
  const resolved = value === undefined ? fallback : value;
  return resolved === null ? "" : ` ${name}="${resolved}"`;
}

export function buildCfdiXml(options: CfdiXmlOptions = {}): string {
  const complement = `${options.localTaxes ?? DEFAULT_LOCAL_TAXES}${options.stamp ?? DEFAULT_STAMP}`;

  return `<?xml version="1.0" encoding="utf-8"?>
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" xmlns:implocal="http://www.sat.gob.mx/implocal" Version="${options.version ?? "4.0"}"${attribute("Serie", options.series, "FAC")}${attribute("Folio", options.folio, "101")} Fecha="2026-12-02T10:00:00" Sello="SELLO-EMISOR-FICTICIO"${attribute("FormaPago", options.paymentForm, "03")} NoCertificado="00001000000700000001" Certificado="CERTIFICADO-FICTICIO" SubTotal="${options.subtotal ?? "1000000.00"}"${options.discount ? ` Descuento="${options.discount}"` : ""} Moneda="MXN" Total="${options.total ?? "1125000.00"}" TipoDeComprobante="${options.voucherType ?? "I"}" Exportacion="01"${attribute("MetodoPago", options.paymentMethod, "PUE")} LugarExpedicion="11000" ${options.rootAttributes ?? ""}>
  ${options.beforeIssuer ?? ""}
  ${options.issuer ?? DEFAULT_ISSUER}
  ${options.recipient ?? DEFAULT_RECIPIENT}
  ${options.concepts ?? DEFAULT_CONCEPTS}
  ${options.taxes ?? DEFAULT_TAXES}
  <cfdi:Complemento>${complement}
  </cfdi:Complemento>
</cfdi:Comprobante>`;
}

/** The Invoice that `buildCfdiXml()` with no options must be read as. */
export const DEFAULT_INVOICE: Invoice = {
  uuid: "11111111-2222-3333-4444-555555555555",
  series: "FAC",
  folio: "101",
  kind: "income",
  issuedAt: "2026-12-02T10:00:00",
  stampedAt: "2026-12-02T10:15:00",
  currency: "MXN",
  paymentForm: "03",
  paymentMethod: "PUE",
  expeditionPostalCode: "11000",
  issuer: { rfc: "CEJ010101AAA", name: "CONSTRUCTORA EJEMPLO", taxRegime: "601" },
  recipient: {
    rfc: "GEJ020202BBB",
    name: "GOBIERNO DE EJEMPLO",
    postalCode: "06000",
    taxRegime: "603",
    cfdiUse: "I01",
  },
  concepts: [
    {
      productCode: "72141104",
      unitCode: "E48",
      quantity: "1",
      description:
        'PAGO DE LA ESTIMACIÓN No. 01 (UNO) DEL CONTRATO EJ-OBRA-001-2026 RELATIVO A "REHABILITACIÓN DE BANQUETAS"',
      unitPrice: 100000000,
      amount: 100000000,
    },
  ],
  subtotal: 100000000,
  discount: 0,
  transferredTaxes: [{ tax: "002", ratePercent: 16, base: 100000000, amount: 16000000 }],
  localWithholdings: [
    { name: "(SICV-COP) 2%", ratePercent: 2, amount: 2000000 },
    { name: "(SRCOP-DF) 1.5 %", ratePercent: 1.5, amount: 1500000 },
  ],
  total: 112500000,
  relatedUuids: [],
  stamp: {
    issuerCertificateNumber: "00001000000700000001",
    satCertificateNumber: "00001000000700000002",
    certificationProviderRfc: "PAC010101AAA",
    cfdiSeal: "SELLO-CFD-FICTICIO",
    satSeal: "SELLO-SAT-FICTICIO",
    originalChain:
      "||1.1|11111111-2222-3333-4444-555555555555|2026-12-02T10:15:00|PAC010101AAA|SELLO-CFD-FICTICIO|00001000000700000002||",
  },
};
