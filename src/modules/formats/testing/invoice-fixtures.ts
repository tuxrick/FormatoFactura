import type { DescriptionHints, EstimateBreakdown, Invoice } from "@/modules/extraction";

/** A made-up certified invoice of SAMPLE_COMPANY to SAMPLE_AGENCY. */
export const SAMPLE_INVOICE: Invoice = {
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
      description: "PAGO DE LA ESTIMACIÓN No. 01",
      unitPrice: 100000000,
      amount: 100000000,
    },
  ],
  subtotal: 100000000,
  discount: 0,
  transferredTaxes: [{ tax: "002", ratePercent: 16, base: 100000000, amount: 16000000 }],
  localWithholdings: [
    { name: "2.0% SICV COP", ratePercent: 2, amount: 2000000 },
    { name: "1.5% SRCOP-DF", ratePercent: 1.5, amount: 1500000 },
  ],
  total: 112500000,
  relatedUuids: [],
  stamp: {
    issuerCertificateNumber: "00001000000700000001",
    satCertificateNumber: "00001000000700000002",
    certificationProviderRfc: "PAC010101AAA",
    cfdiSeal: "SELLO-CFD-FICTICIO-ABCDEFGH",
    satSeal: "SELLO-SAT-FICTICIO",
    originalChain: "||1.1|11111111-2222-3333-4444-555555555555|2026-12-02T10:15:00|PAC010101AAA|SELLO-CFD-FICTICIO-ABCDEFGH|00001000000700000002||",
  },
};

export const SAMPLE_BREAKDOWN: EstimateBreakdown = {
  estimateAmount: 100000000,
  estimateTaxes: SAMPLE_INVOICE.transferredTaxes,
  transferredTaxes: 16000000,
  estimateTotal: 116000000,
  advanceAmortization: null,
  invoicedTotal: 116000000,
  deductions: SAMPLE_INVOICE.localWithholdings,
  totalDeductions: 3500000,
  netAmount: 112500000,
  matchesInvoiceTotal: true,
};

/** A description that says nothing about the estimate. */
export const NO_HINTS: DescriptionHints = {
  estimateNumber: null,
  estimatePeriod: null,
  contractPeriod: null,
  contractNumber: null,
  worksDescription: null,
  workFronts: [],
};
