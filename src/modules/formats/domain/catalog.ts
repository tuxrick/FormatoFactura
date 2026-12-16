import type { Cents } from "@/shared/lib/money";
import type { IsoDate } from "@/shared/lib/dates";

/**
 * What the CFDI does not say and stays the same from one invoice to the next:
 * who each company is and how it looks, who each agency is and how it wants
 * its invoices, and the contracts between them.
 */

/**
 * Page designs a company can take, so invoices from different companies do
 * not look alike: each one sets the header, the section titles, the boxes and
 * the type, and the company's colors and logo go on top.
 */
export const LAYOUT_NAMES = ["band", "classic", "form", "ledger", "minimal", "rounded", "frame"] as const;

export type LayoutName = (typeof LAYOUT_NAMES)[number];

/**
 * How a company's invoices look. Every company keeps its own design: the
 * layout gives the arrangement, the colors and logo make it theirs.
 */
export interface CompanyDesign {
  layout: LayoutName;
  /** Main color, "#rrggbb": headings, bands and rules. */
  primaryColor: string;
  /** Secondary colors, e.g. the stripe under a band header. */
  accentColors: string[];
  /** The company's logo; null prints the company name instead. */
  logo: CompanyLogo | null;
}

/** A logo image, already loaded: the catalog may not live on a disk. */
export interface CompanyLogo {
  format: "png" | "jpg";
  data: Uint8Array;
}

export interface BankAccount {
  bank: string;
  account: string | null;
  /** Interbank account number (CLABE). */
  clabe: string;
  branch: string | null;
  plaza: string | null;
}

/** A person who signs, with the title printed under the name. */
export interface Signer {
  name: string;
  title: string;
}

/** One signature space at the foot of the invoice. */
export interface SignatureBlock {
  /** Printed above the line, e.g. "REVISÓ" or "CONTRATISTA". */
  heading: string | null;
  name: string;
  /** Lines under the name: position and, if any, organization. */
  lines: string[];
}

/**
 * A company that issues invoices. Address, bank account and legal
 * representative may still be unknown (null): see `missing-data.ts`.
 */
export interface Company {
  rfc: string;
  /** Name as on the CFDI and the header, without the corporate type. */
  name: string;
  /** Full legal name, e.g. "CONSTRUCTORA EJEMPLO, S.A. DE C.V.". */
  legalName: string;
  address: string | null;
  bankAccount: BankAccount | null;
  legalRepresentative: Signer | null;
  design: CompanyDesign;
}

/**
 * A government agency (or any client) and the rules for its invoices. The
 * CFDI names only the taxpayer ("GOBIERNO DE LA CIUDAD DE MEXICO"); the agency
 * says which office pays and how it wants the document signed.
 */
export interface Agency {
  id: string;
  /**
   * How people tell it apart when choosing it, e.g. "GOBIERNO DE LA CIUDAD DE
   * MÉXICO · OBRAS"; null to use `recipientName`. Never printed.
   */
  label: string | null;
  rfc: string;
  /** Recipient as printed, e.g. "GOBIERNO DE LA CIUDAD DE MÉXICO / ALCALDÍA ÁLVARO OBREGÓN". */
  recipientName: string;
  /** Who pays, as written after "RECIBÍ DEL". */
  payerName: string;
  address: string | null;
  /** Heading over the contractor's signature, e.g. "CONTRATISTA"; null for none. */
  contractorHeading: string | null;
  /** The agency's own signatures, after the contractor's. */
  signatures: SignatureBlock[];
  /** Label of a late-delivery sanction line the agency always wants listed; null if it does not. */
  sanctionLabel: string | null;
  /** Columns of the budget key table (clave presupuestal); empty if it does not ask for one. */
  budgetKeyColumns: string[];
}

export interface DateRange {
  from: IsoDate;
  to: IsoDate;
}

export interface Contract {
  /** How the catalog and requests name the contract; usually its number. */
  id: string;
  /** Contract number as printed, e.g. "AAO-DGODU-LPN-L-1-026-2026"; null while unknown. */
  number: string | null;
  companyRfc: string;
  agencyId: string;
  /** What the contract is about, printed in the description; empty when unknown or not printed. */
  worksDescription: string;
  /** Null when unknown or the agency does not print it. */
  period: DateRange | null;
  /** Contracted amount including VAT; null when the agency does not print it. */
  contractedAmount: Cents | null;
  /** Replaces the agency's signatures when this contract has other officials. */
  signatures: SignatureBlock[] | null;
}
