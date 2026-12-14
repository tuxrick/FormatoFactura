import type { Agency, Company, Contract } from "../../domain/catalog";

/** Where companies, agencies and contracts are kept. */
export interface CatalogRepository {
  findCompany(rfc: string): Promise<Company | null>;
  findAgency(id: string): Promise<Agency | null>;
  /** Agencies billed under one taxpayer RFC, in catalog order. */
  listAgencies(rfc: string): Promise<Agency[]>;
  findContract(id: string): Promise<Contract | null>;
  /** Contracts of one company, in catalog order. */
  listContracts(companyRfc: string): Promise<Contract[]>;
}
