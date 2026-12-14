import { XMLParser, XMLValidator } from "fast-xml-parser";
import { parseAmountToCents, type Cents } from "@/shared/lib/money";
import type {
  CfdiReader,
  ReadCfdiResult,
  UnreadableReason,
} from "../application/ports/cfdi-reader";
import type {
  Invoice,
  InvoiceConcept,
  InvoiceKind,
  LocalWithholding,
  TransferredTax,
} from "../domain/invoice";

type XmlNode = Record<string, unknown>;

const SUPPORTED_VERSION = "4.0";

const KIND_BY_VOUCHER_TYPE: Record<string, InvoiceKind> = {
  I: "income",
  E: "credit-note",
};

/** Elements that may repeat; the parser always returns them as lists. */
const REPEATABLE_ELEMENTS = new Set([
  "Complemento",
  "CfdiRelacionados",
  "CfdiRelacionado",
  "Concepto",
  "Traslado",
  "RetencionesLocales",
]);

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  // CFDI issuers pick their own prefixes; only the local names are stable.
  removeNSPrefix: true,
  // Keep every value as text: amounts are converted to cents explicitly.
  parseAttributeValue: false,
  parseTagValue: false,
  // Descriptions carry line breaks as numeric references (&#xA;), which the
  // parser only decodes with this option on.
  htmlEntities: true,
  isArray: (name) => REPEATABLE_ELEMENTS.has(name),
});

class Unreadable extends Error {
  constructor(readonly reason: UnreadableReason) {
    super(reason);
  }
}

function isNode(value: unknown): value is XmlNode {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function child(node: XmlNode, name: string): XmlNode | null {
  const value = node[name];
  return isNode(value) ? value : null;
}

function children(node: XmlNode | null, name: string): XmlNode[] {
  const value = node?.[name];
  return Array.isArray(value) ? value.filter(isNode) : [];
}

function optionalText(node: XmlNode, attribute: string): string | null {
  const value = node[attribute];
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function text(node: XmlNode | null, attribute: string): string {
  const value = node ? optionalText(node, attribute) : null;
  if (value === null) throw new Unreadable("incomplete");
  return value;
}

function amount(node: XmlNode | null, attribute: string): Cents {
  const cents = parseAmountToCents(text(node, attribute));
  if (cents === null) throw new Unreadable("incomplete");
  return cents;
}

function percent(node: XmlNode, attribute: string, scale: number): number {
  const value = Number(text(node, attribute));
  if (!Number.isFinite(value)) throw new Unreadable("incomplete");
  // Rounded to drop floating-point noise such as 0.16 * 100 = 16.000000000000004.
  return Math.round(value * scale * 1e6) / 1e6;
}

function readConcepts(voucher: XmlNode): InvoiceConcept[] {
  const concepts = children(child(voucher, "Conceptos"), "Concepto").map((concept) => ({
    productCode: text(concept, "ClaveProdServ"),
    unitCode: text(concept, "ClaveUnidad"),
    quantity: text(concept, "Cantidad"),
    description: text(concept, "Descripcion"),
    unitPrice: amount(concept, "ValorUnitario"),
    amount: amount(concept, "Importe"),
  }));
  if (concepts.length === 0) throw new Unreadable("incomplete");
  return concepts;
}

function readTransferredTaxes(voucher: XmlNode): TransferredTax[] {
  const taxes = child(voucher, "Impuestos");
  return children(taxes && child(taxes, "Traslados"), "Traslado").map((transfer) => ({
    tax: text(transfer, "Impuesto"),
    // TasaOCuota is a fraction: "0.160000" means 16 %.
    ratePercent: percent(transfer, "TasaOCuota", 100),
    base: amount(transfer, "Base"),
    amount: amount(transfer, "Importe"),
  }));
}

function readLocalWithholdings(complements: XmlNode[]): LocalWithholding[] {
  return complements
    .flatMap((complement) => children(child(complement, "ImpuestosLocales"), "RetencionesLocales"))
    .map((withholding) => ({
      name: text(withholding, "ImpLocRetenido"),
      // TasadeRetencion is already a percentage: "2.00" means 2 %.
      ratePercent: percent(withholding, "TasadeRetencion", 1),
      amount: amount(withholding, "Importe"),
    }));
}

function readRelatedUuids(voucher: XmlNode): string[] {
  return children(voucher, "CfdiRelacionados")
    .flatMap((group) => children(group, "CfdiRelacionado"))
    .map((related) => text(related, "UUID").toLowerCase());
}

function toInvoice(voucher: XmlNode): Invoice {
  if (optionalText(voucher, "Version") !== SUPPORTED_VERSION) {
    throw new Unreadable("unsupported-version");
  }
  const kind = KIND_BY_VOUCHER_TYPE[text(voucher, "TipoDeComprobante")];
  if (!kind) throw new Unreadable("unsupported-kind");

  const complements = children(voucher, "Complemento");
  const stamp = complements
    .map((complement) => child(complement, "TimbreFiscalDigital"))
    .find((node) => node !== null);
  if (!stamp) throw new Unreadable("not-stamped");

  const issuer = child(voucher, "Emisor");
  const recipient = child(voucher, "Receptor");

  return {
    uuid: text(stamp, "UUID").toLowerCase(),
    series: optionalText(voucher, "Serie"),
    folio: optionalText(voucher, "Folio"),
    kind,
    issuedAt: text(voucher, "Fecha"),
    stampedAt: text(stamp, "FechaTimbrado"),
    currency: text(voucher, "Moneda"),
    paymentForm: optionalText(voucher, "FormaPago"),
    paymentMethod: optionalText(voucher, "MetodoPago"),
    expeditionPostalCode: text(voucher, "LugarExpedicion"),
    issuer: {
      rfc: text(issuer, "Rfc"),
      name: text(issuer, "Nombre"),
      taxRegime: text(issuer, "RegimenFiscal"),
    },
    recipient: {
      rfc: text(recipient, "Rfc"),
      name: text(recipient, "Nombre"),
      postalCode: text(recipient, "DomicilioFiscalReceptor"),
      taxRegime: text(recipient, "RegimenFiscalReceptor"),
      cfdiUse: text(recipient, "UsoCFDI"),
    },
    concepts: readConcepts(voucher),
    subtotal: amount(voucher, "SubTotal"),
    discount: optionalText(voucher, "Descuento") === null ? 0 : amount(voucher, "Descuento"),
    transferredTaxes: readTransferredTaxes(voucher),
    localWithholdings: readLocalWithholdings(complements),
    total: amount(voucher, "Total"),
    relatedUuids: readRelatedUuids(voucher),
    stamp: {
      issuerCertificateNumber: text(voucher, "NoCertificado"),
      satCertificateNumber: text(stamp, "NoCertificadoSAT"),
      certificationProviderRfc: text(stamp, "RfcProvCertif"),
      cfdiSeal: text(stamp, "SelloCFD"),
      satSeal: text(stamp, "SelloSAT"),
      originalChain: stampOriginalChain(stamp),
    },
  };
}

/**
 * Original chain of the stamp complement (TFD 1.1), built from the values
 * exactly as issued: Version|UUID|FechaTimbrado|RfcProvCertif|Leyenda|SelloCFD|NoCertificadoSAT.
 */
function stampOriginalChain(stamp: XmlNode): string {
  const fields = [
    text(stamp, "Version"),
    text(stamp, "UUID"),
    text(stamp, "FechaTimbrado"),
    text(stamp, "RfcProvCertif"),
    optionalText(stamp, "Leyenda"),
    text(stamp, "SelloCFD"),
    text(stamp, "NoCertificadoSAT"),
  ].filter((field): field is string => field !== null);
  return `||${fields.join("|")}||`;
}

/** Adapter: reads the XML of a CFDI 4.0 with fast-xml-parser. */
export class XmlCfdiReader implements CfdiReader {
  read(xml: string): ReadCfdiResult {
    // A CFDI never declares a DOCTYPE; refusing it rules out entity attacks.
    if (/<!DOCTYPE/i.test(xml) || XMLValidator.validate(xml) !== true) {
      return { ok: false, reason: "malformed-xml" };
    }

    const voucher = child(parser.parse(xml) as XmlNode, "Comprobante");
    if (!voucher) {
      return { ok: false, reason: "not-cfdi" };
    }

    try {
      return { ok: true, invoice: toInvoice(voucher) };
    } catch (error) {
      if (error instanceof Unreadable) {
        return { ok: false, reason: error.reason };
      }
      throw error;
    }
  }
}
