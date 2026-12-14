import type { CatalogRepository } from "../application/ports/catalog-repository";
import type { Agency, Company, CompanyLogo, Contract } from "../domain/catalog";
import type { CatalogFiles, WritableCatalogFiles } from "./catalog-files";
import { catalogSchema, describeIssues, type CatalogFile } from "./json-schemas";

export const CATALOG_FILE_NAME = "catalog.json";

/** The catalog is missing or cannot be used; it is a setup error, not user input. */
export class InvalidCatalogError extends Error {
  constructor(location: string, problems: string[]) {
    super(`El catálogo en ${location} no es válido:\n- ${problems.join("\n- ")}`);
    this.name = "InvalidCatalogError";
  }
}

const LOGO_FORMATS: Record<string, CompanyLogo["format"]> = { png: "png", jpg: "jpg", jpeg: "jpg" };

function logoFormat(name: string): CompanyLogo["format"] | null {
  return LOGO_FORMATS[name.split(".").pop()?.toLowerCase() ?? ""] ?? null;
}

async function readRequired(files: CatalogFiles, name: string): Promise<Uint8Array> {
  let data: Uint8Array | null;
  try {
    data = await files.read(name);
  } catch (error) {
    throw new InvalidCatalogError(files.location, [`${name}: ${(error as Error).message}`]);
  }
  if (data === null) throw new InvalidCatalogError(files.location, [`No existe el archivo ${name}`]);
  return data;
}

/** Reads `catalog.json` and checks it against the schema. */
export async function loadCatalogFile(files: CatalogFiles): Promise<CatalogFile> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(await readRequired(files, CATALOG_FILE_NAME)));
  } catch (error) {
    if (error instanceof InvalidCatalogError) throw error;
    throw new InvalidCatalogError(files.location, [`${CATALOG_FILE_NAME}: ${(error as Error).message}`]);
  }

  const result = catalogSchema.safeParse(parsed);
  if (!result.success) {
    throw new InvalidCatalogError(files.location, describeIssues(result.error));
  }
  return result.data;
}

/** The logo files a catalog names, each once. */
function logoNames(catalog: CatalogFile): string[] {
  const names = catalog.companies.map((company) => company.design.logo).filter((logo) => logo !== null);
  return [...new Set(names)];
}

/**
 * Copies a catalog (its `catalog.json` and logos) to another place, such as
 * the Blob store of production. It is checked first, so a broken catalog
 * never replaces a working one. Returns the files copied.
 */
export async function copyCatalog(from: CatalogFiles, to: WritableCatalogFiles): Promise<string[]> {
  const catalog = await loadCatalogFile(from);
  const names = logoNames(catalog);
  const unsupported = names.filter((name) => logoFormat(name) === null);
  if (unsupported.length > 0) {
    throw new InvalidCatalogError(from.location, unsupported.map((name) => `${name}: el logotipo debe ser PNG o JPG`));
  }
  const logos = await Promise.all(names.map(async (name) => [name, await readRequired(from, name)] as const));

  for (const [name, data] of logos) await to.write(name, data);
  // The catalog goes last: it only points at logos that are already there.
  await to.write(CATALOG_FILE_NAME, await readRequired(from, CATALOG_FILE_NAME));
  return [...names, CATALOG_FILE_NAME];
}

/**
 * Adapter: a catalog made of a `catalog.json` and the companies' logos,
 * wherever the files live. It is read on every lookup, so a new catalog shows
 * up without restarting.
 */
export class JsonCatalogRepository implements CatalogRepository {
  constructor(private readonly files: CatalogFiles) {}

  private async logo(name: string | null): Promise<CompanyLogo | null> {
    if (name === null) return null;
    const format = logoFormat(name);
    if (format === null) {
      throw new InvalidCatalogError(this.files.location, [`${name}: el logotipo debe ser PNG o JPG`]);
    }
    return { format, data: await readRequired(this.files, name) };
  }

  async findCompany(rfc: string): Promise<Company | null> {
    const company = (await loadCatalogFile(this.files)).companies.find((item) => item.rfc === rfc);
    if (!company) return null;
    const { logo, ...design } = company.design;
    return { ...company, design: { ...design, logo: await this.logo(logo) } };
  }

  async findAgency(id: string): Promise<Agency | null> {
    return (await loadCatalogFile(this.files)).agencies.find((agency) => agency.id === id) ?? null;
  }

  async listAgencies(rfc: string): Promise<Agency[]> {
    return (await loadCatalogFile(this.files)).agencies.filter((agency) => agency.rfc === rfc);
  }

  async findContract(id: string): Promise<Contract | null> {
    return (await loadCatalogFile(this.files)).contracts.find((contract) => contract.id === id) ?? null;
  }

  async listContracts(companyRfc: string): Promise<Contract[]> {
    return (await loadCatalogFile(this.files)).contracts.filter((contract) => contract.companyRfc === companyRfc);
  }
}
