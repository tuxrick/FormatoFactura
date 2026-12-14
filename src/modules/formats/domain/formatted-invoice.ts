import type { EstimateBreakdown, Invoice } from "@/modules/extraction";
import { amountInWords, cardinalInWords } from "@/shared/lib/amount-in-words";
import { formatLongDate, formatTimestamp } from "@/shared/lib/dates";
import { formatCents, type Cents } from "@/shared/lib/money";
import type { Agency, Company, CompanyDesign, Contract, DateRange, SignatureBlock } from "./catalog";
import type { EstimateRequest } from "./estimate-request";
import { completeData, type CompletableField, type CompletedData } from "./missing-data";
import {
  describeCfdiUse,
  describeCurrency,
  describePaymentForm,
  describePaymentMethod,
  describeTaxRegime,
  taxName,
} from "./sat-catalogs";

/**
 * The invoice ready to print: every value already worded and formatted the
 * way the agency asks. A renderer only lays it out; it decides nothing.
 */
export interface LabeledValue {
  label: string;
  value: string;
}

export interface AmountLine {
  label: string;
  amount: string;
}

export interface Party {
  name: string;
  rfc: string;
  /** Address, tax regime and the like, one per line. */
  lines: string[];
}

export interface FormattedInvoice {
  design: CompanyDesign;
  title: string;
  /** Series and folio, e.g. "FA 18"; empty when the CFDI has neither. */
  seriesFolio: string;
  issuer: Party;
  recipient: Party;
  fiscalDetails: LabeledValue[];
  description: {
    paragraphs: string[];
    details: LabeledValue[];
  };
  /** The breakdown agencies ask for, in sections separated by a blank line. */
  estimate: AmountLine[][];
  bankLines: string[];
  budgetKey: { columns: string[]; values: string[] } | null;
  /** The CFDI's own amounts, as the tax authority certified them. */
  cfdiSummary: AmountLine[];
  amountInWords: string;
  paymentDetails: LabeledValue[];
  seals: { cfdi: string; sat: string; originalChain: string };
  /** Text of the QR code: the SAT verification address. */
  qrContent: string;
  signatures: SignatureBlock[];
  /** Anything a person should check before sending the document. */
  warnings: string[];
  /**
   * Data neither the catalog nor the request provided. The document leaves it
   * out; whoever generates it must be told so it can be typed in.
   */
  missing: CompletableField[];
}

export interface FormattingInput {
  invoice: Invoice;
  breakdown: EstimateBreakdown;
  request: EstimateRequest;
  company: Company;
  agency: Agency;
  contract: Contract;
}

const VAT = "002";
const SAT_VERIFICATION_URL = "https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx";

function seriesFolio(invoice: Invoice): string {
  return [invoice.series, invoice.folio].filter(Boolean).join(" ");
}

function rangeText({ from, to }: DateRange): string {
  return `DEL ${formatLongDate(from)} AL ${formatLongDate(to)}`;
}

function estimateNumberText(value: number): string {
  return `${String(value).padStart(2, "0")} (${cardinalInWords(value)})`;
}

function hasVat(invoice: Invoice): boolean {
  return invoice.transferredTaxes.some((tax) => tax.tax === VAT);
}

/** Address printed by the SAT QR code; `fe` is the end of the CFDI seal. */
export function satVerificationUrl(invoice: Invoice): string {
  const params = new URLSearchParams({
    id: invoice.uuid.toUpperCase(),
    re: invoice.issuer.rfc,
    rr: invoice.recipient.rfc,
    tt: (invoice.total / 100).toFixed(2),
    fe: invoice.stamp.cfdiSeal.slice(-8),
  });
  return `${SAT_VERIFICATION_URL}?${params.toString()}`;
}

/** Formatting input plus the completable data already resolved. */
type Context = FormattingInput & { data: CompletedData["values"] };

function receiptParagraph({ invoice, breakdown, request, agency, data }: Context): string {
  const amount = breakdown.invoicedTotal;
  const estimate = request.estimate
    ? ` POR CONCEPTO DE PAGO DE LA ESTIMACIÓN No. ${estimateNumberText(request.estimate.number)}`
    : "";
  const contract = data["contract.number"] ? ` DEL CONTRATO No. ${data["contract.number"]}` : "";
  const concept = `${estimate}${contract}`;
  const vat = hasVat(invoice) ? " INCLUYE I.V.A" : "";
  // "I.V.A" takes its last period from the end of the sentence when nothing follows.
  const tail = concept ? `${vat && `${vat}.`},${concept}.` : `${vat}.`;
  return `RECIBÍ DEL ${agency.payerName} LA CANTIDAD DE ${formatCents(amount)} (${amountInWords(amount)})${tail}`;
}

function description(context: Context): FormattedInvoice["description"] {
  const { invoice, request, contract, data } = context;

  if (invoice.kind === "credit-note") {
    const contractNumber = data["contract.number"];
    return {
      paragraphs: invoice.concepts.map((concept) => concept.description),
      details: [
        ...(contractNumber ? [{ label: "CONTRATO", value: contractNumber }] : []),
        ...invoice.relatedUuids.map((uuid) => ({ label: "CFDI RELACIONADO", value: uuid })),
      ],
    };
  }

  const details: LabeledValue[] = [];
  if (request.estimate?.period) {
    details.push({ label: "PERIODO DE LA ESTIMACIÓN", value: rangeText(request.estimate.period) });
  }
  if (contract.period) {
    details.push({ label: "PERIODO DEL CONTRATO", value: rangeText(contract.period) });
  }
  if (request.billedFront) {
    details.push({ label: "FRENTE FACTURADO", value: request.billedFront });
  }
  if (contract.contractedAmount !== null) {
    details.push({ label: "IMPORTE CONTRATADO CON I.V.A.", value: formatCents(contract.contractedAmount) });
  }

  const paragraphs = [receiptParagraph(context), contract.worksDescription].filter((paragraph) => paragraph !== "");
  return { paragraphs, details };
}

function line(label: string, amount: Cents): AmountLine {
  return { label, amount: formatCents(amount) };
}

function transferredTaxLabel(tax: Invoice["transferredTaxes"][number]): string {
  return tax.tax === VAT ? `${tax.ratePercent}% I.V.A.` : `${taxName(tax.tax)} ${tax.ratePercent}%`;
}

/** The agency's breakdown, and the net amount once the sanction is deducted too. */
function estimateSections({ invoice, breakdown, request, agency }: FormattingInput) {
  const charges = [
    line(invoice.kind === "income" ? "IMPORTE DE LA ESTIMACIÓN" : "IMPORTE", breakdown.estimateAmount),
    ...breakdown.estimateTaxes.map((tax) => line(transferredTaxLabel(tax), tax.amount)),
    line("SUBTOTAL", breakdown.estimateTotal),
  ];
  const amortization = breakdown.advanceAmortization;
  const amortizationLines = amortization
    ? [
        [
          line("AMORTIZACIÓN DE ANTICIPO", amortization.amount),
          ...amortization.taxes.map((tax) => line(transferredTaxLabel(tax), tax.amount)),
          line("SUBTOTAL", amortization.total),
        ],
      ]
    : [];

  const deductionLines = breakdown.deductions.map((deduction) => line(deduction.name, deduction.amount));
  if (agency.sanctionLabel !== null || request.sanctionAmount > 0) {
    deductionLines.push(line(agency.sanctionLabel ?? "SANCIÓN", request.sanctionAmount));
  }
  const totalDeductions = breakdown.totalDeductions + request.sanctionAmount;
  const netAmount = breakdown.invoicedTotal - totalDeductions;

  const totals = [
    line("TOTAL FACTURADO", breakdown.invoicedTotal),
    line("TOTAL DEDUCCIONES", totalDeductions),
    line("IMPORTE LÍQUIDO", netAmount),
  ];

  const deductionSections =
    deductionLines.length > 0 ? [[...deductionLines, line("TOTAL DEDUCCIONES", totalDeductions)]] : [];
  const sections = [charges, ...amortizationLines, ...deductionSections, totals];
  return { sections, netAmount };
}

/** Bank lines; what is unknown is left out, never printed as a placeholder. */
function bankLines({ company, data }: Context): string[] {
  const account = company.bankAccount;
  const lines: string[] = [];
  if (data["issuer.bank"]) lines.push(`BANCO: ${data["issuer.bank"]}`);
  if (account?.account) lines.push(`CUENTA: ${account.account}`);
  if (data["issuer.clabe"]) lines.push(`CLABE INTERBANCARIA: ${data["issuer.clabe"]}`);
  const branch = [
    account?.branch && `CLAVE DE SUCURSAL: ${account.branch}`,
    account?.plaza && `PLAZA: ${account.plaza}`,
  ].filter(Boolean);
  if (branch.length > 0) lines.push(branch.join("  "));
  return lines;
}

function cfdiSummary(invoice: Invoice): AmountLine[] {
  return [
    line("SUBTOTAL", invoice.subtotal),
    ...invoice.transferredTaxes.map((tax) =>
      line(`TRASLADO ${taxName(tax.tax)} TASA ${(tax.ratePercent / 100).toFixed(6)}`, tax.amount),
    ),
    ...invoice.localWithholdings.map((withholding) => line(withholding.name, withholding.amount)),
    line("TOTAL", invoice.total),
  ];
}

function fiscalDetails(invoice: Invoice): LabeledValue[] {
  return [
    { label: "FOLIO FISCAL", value: invoice.uuid.toUpperCase() },
    { label: "FECHA DE EMISIÓN", value: formatTimestamp(invoice.issuedAt) },
    { label: "FECHA DE CERTIFICACIÓN", value: formatTimestamp(invoice.stampedAt) },
    { label: "LUGAR DE EXPEDICIÓN", value: invoice.expeditionPostalCode },
    { label: "CERTIFICADO DEL EMISOR", value: invoice.stamp.issuerCertificateNumber },
    { label: "CERTIFICADO DEL SAT", value: invoice.stamp.satCertificateNumber },
    { label: "RFC PROV. DE CERTIFICACIÓN", value: invoice.stamp.certificationProviderRfc },
    { label: "USO CFDI", value: describeCfdiUse(invoice.recipient.cfdiUse) },
  ];
}

function paymentDetails(invoice: Invoice): LabeledValue[] {
  const details = [
    {
      label: "TIPO DE COMPROBANTE",
      value: invoice.kind === "income" ? "I - Ingreso" : "E - Egreso",
    },
    { label: "FORMA DE PAGO", value: describePaymentForm(invoice.paymentForm) },
    { label: "MÉTODO DE PAGO", value: describePaymentMethod(invoice.paymentMethod) },
    { label: "MONEDA", value: describeCurrency(invoice.currency) },
    { label: "VERSIÓN", value: "4.0" },
  ];
  return details.filter((detail) => detail.value !== "");
}

function signatures({ company, agency, contract, data }: Context): SignatureBlock[] {
  const contractor: SignatureBlock = {
    heading: agency.contractorHeading,
    // Without a name the signature line stays, empty, ready to be signed.
    name: data["issuer.representative"] ?? "",
    lines: [data["issuer.representativeTitle"] ?? "", company.legalName].filter((line) => line !== ""),
  };
  return [contractor, ...(contract.signatures ?? agency.signatures)];
}

function partyLines(address: string | null, taxRegime: string): string[] {
  const regime = `RÉGIMEN FISCAL: ${describeTaxRegime(taxRegime)}`;
  return address ? [address, regime] : [regime];
}

/** Applies the company's design and the agency's rules to a certified invoice. */
export function composeFormattedInvoice(input: FormattingInput): FormattedInvoice {
  const { invoice, breakdown, request, company, agency, contract } = input;
  const { values, missing } = completeData(company, agency, contract, request.supplements);
  const context: Context = { ...input, data: values };
  const { sections, netAmount } = estimateSections(input);

  const warnings: string[] = [];
  if (!breakdown.matchesInvoiceTotal) {
    warnings.push(
      `El importe líquido calculado (${formatCents(breakdown.netAmount)}) no coincide con el total del CFDI (${formatCents(invoice.total)}).`,
    );
  }
  if (request.sanctionAmount > 0) {
    warnings.push(
      `La sanción de ${formatCents(request.sanctionAmount)} no está en el CFDI: el importe líquido (${formatCents(netAmount)}) es menor que su total.`,
    );
  }

  return {
    design: company.design,
    title: invoice.kind === "income" ? "FACTURA" : "NOTA DE CRÉDITO",
    seriesFolio: seriesFolio(invoice),
    issuer: {
      name: company.name,
      rfc: invoice.issuer.rfc,
      lines: partyLines(values["issuer.address"], invoice.issuer.taxRegime),
    },
    recipient: {
      name: agency.recipientName,
      rfc: invoice.recipient.rfc,
      lines: partyLines(values["recipient.address"], invoice.recipient.taxRegime),
    },
    fiscalDetails: fiscalDetails(invoice),
    description: description(context),
    estimate: sections,
    bankLines: bankLines(context),
    budgetKey:
      agency.budgetKeyColumns.length > 0
        ? { columns: agency.budgetKeyColumns, values: request.budgetKey }
        : null,
    cfdiSummary: cfdiSummary(invoice),
    amountInWords: amountInWords(invoice.total),
    paymentDetails: paymentDetails(invoice),
    seals: {
      cfdi: invoice.stamp.cfdiSeal,
      sat: invoice.stamp.satSeal,
      originalChain: invoice.stamp.originalChain,
    },
    qrContent: satVerificationUrl(invoice),
    signatures: signatures(context),
    warnings,
    missing,
  };
}
