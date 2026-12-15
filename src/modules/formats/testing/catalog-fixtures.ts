import type { CatalogRepository } from "../application/ports/catalog-repository";
import type { Agency, Company, Contract } from "../domain/catalog";
import type { EstimateRequest } from "../domain/estimate-request";

/**
 * A made-up catalog that matches the made-up CFDI of the extraction module
 * (issuer CEJ010101AAA, recipient GEJ020202BBB). Names, accounts and people
 * are fictitious.
 */
export const SAMPLE_COMPANY: Company = {
  rfc: "CEJ010101AAA",
  name: "CONSTRUCTORA EJEMPLO",
  legalName: "CONSTRUCTORA EJEMPLO, S.A. DE C.V.",
  address: "CALLE FICTICIA 123, COL. CENTRO, C.P. 01000, CIUDAD DE MÉXICO",
  bankAccount: {
    bank: "BANCO EJEMPLO",
    account: "0123456789",
    clabe: "000000000000000001",
    branch: "0001",
    plaza: "01 CIUDAD DE MÉXICO",
  },
  legalRepresentative: { name: "C. PERSONA DE EJEMPLO", title: "APODERADO LEGAL" },
  design: {
    layout: "band",
    primaryColor: "#1f2937",
    accentColors: ["#2563eb", "#9ca3af"],
    logo: null,
  },
};

export const SAMPLE_AGENCY: Agency = {
  id: "ejemplo-obras",
  label: null,
  rfc: "GEJ020202BBB",
  recipientName: "GOBIERNO DE EJEMPLO / DIRECCIÓN DE OBRAS",
  payerName: "GOBIERNO DE EJEMPLO, DIRECCIÓN DE OBRAS",
  address: "AVENIDA DE EJEMPLO 77, COL. CENTRO, C.P. 06000, CIUDAD DE MÉXICO",
  contractorHeading: "CONTRATISTA",
  signatures: [
    {
      heading: "DIRECTOR GENERAL DE OBRAS",
      name: "ING. FUNCIONARIO DE EJEMPLO",
      lines: ["DIRECTOR GENERAL DE OBRAS"],
    },
  ],
  sanctionLabel: null,
  budgetKeyColumns: [],
};

export const SAMPLE_CONTRACT: Contract = {
  id: "EJ-OBRA-001-2026",
  number: "EJ-OBRA-001-2026",
  companyRfc: SAMPLE_COMPANY.rfc,
  agencyId: SAMPLE_AGENCY.id,
  worksDescription: "REHABILITACIÓN DE BANQUETAS EN DIVERSAS COLONIAS.",
  period: { from: "2026-11-01", to: "2026-12-31" },
  contractedAmount: 1_000_000_000,
  signatures: null,
};

export const SAMPLE_REQUEST: EstimateRequest = {
  contractId: SAMPLE_CONTRACT.id,
  unlistedContract: null,
  estimate: { number: "1", period: { from: "2026-11-01", to: "2026-11-15" } },
  billedFront: "FRENTE 01 COLONIA CENTRO",
  sanctionAmount: 0,
  budgetKey: [],
  supplements: {},
};

/** Test double of the catalog, kept in memory. */
export class InMemoryCatalogRepository implements CatalogRepository {
  constructor(
    private readonly catalog: { companies: Company[]; agencies: Agency[]; contracts: Contract[] } = {
      companies: [SAMPLE_COMPANY],
      agencies: [SAMPLE_AGENCY],
      contracts: [SAMPLE_CONTRACT],
    },
  ) {}

  async findCompany(rfc: string) {
    return this.catalog.companies.find((company) => company.rfc === rfc) ?? null;
  }

  async findAgency(id: string) {
    return this.catalog.agencies.find((agency) => agency.id === id) ?? null;
  }

  async listAgencies(rfc: string) {
    return this.catalog.agencies.filter((agency) => agency.rfc === rfc);
  }

  async findContract(id: string) {
    return this.catalog.contracts.find((contract) => contract.id === id) ?? null;
  }

  async listContracts(companyRfc: string) {
    return this.catalog.contracts.filter((contract) => contract.companyRfc === companyRfc);
  }
}
