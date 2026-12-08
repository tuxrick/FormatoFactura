import { readFile } from "node:fs/promises";
import path from "node:path";
import type { CatalogRepository } from "../application/ports/catalog-repository";
import type { Agency, Company, Contract } from "../domain/catalog";
import { catalogSchema, describeIssues, type CatalogFile } from "./json-schemas";

export const CATALOG_FILE_NAME = "catalog.json";

/** The catalog file exists but cannot be used; it is a setup error, not user input. */
export class InvalidCatalogError extends Error {
  constructor(file: string, problems: string[]) {
    super(`El catálogo ${file} no es válido:\n- ${problems.join("\n- ")}`);
    this.name = "InvalidCatalogError";
  }
}

function toCompany(company: CatalogFile["companies"][number], directory: string): Company {
  const { logo, ...design } = company.design;
  return {
    ...company,
    design: { ...design, logoPath: logo === null ? null : path.resolve(directory, logo) },
  };
}

/**
 * Adapter: a folder with a `catalog.json` and the companies' logos. The file
 * is read on every lookup, so edits show up without restarting.
 */
export class JsonCatalogRepository implements CatalogRepository {
  constructor(private readonly directory: string) {}

  private async load(): Promise<CatalogFile> {
    const file = path.join(this.directory, CATALOG_FILE_NAME);
    let parsed: unknown;
    try {
      parsed = JSON.parse(await readFile(file, "utf8"));
    } catch (error) {
      throw new InvalidCatalogError(file, [(error as Error).message]);
    }

    const result = catalogSchema.safeParse(parsed);
    if (!result.success) {
      throw new InvalidCatalogError(file, describeIssues(result.error));
    }
    return result.data;
  }

  async findCompany(rfc: string): Promise<Company | null> {
    const company = (await this.load()).companies.find((item) => item.rfc === rfc);
    return company ? toCompany(company, this.directory) : null;
  }

  async findAgency(id: string): Promise<Agency | null> {
    return (await this.load()).agencies.find((agency) => agency.id === id) ?? null;
  }

  async findContract(id: string): Promise<Contract | null> {
    return (await this.load()).contracts.find((contract) => contract.id === id) ?? null;
  }

  async listContracts(companyRfc: string): Promise<Contract[]> {
    return (await this.load()).contracts.filter((contract) => contract.companyRfc === companyRfc);
  }
}
