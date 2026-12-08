// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAMPLE_AGENCY, SAMPLE_COMPANY, SAMPLE_CONTRACT } from "../testing/catalog-fixtures";
import { CATALOG_FILE_NAME, InvalidCatalogError, JsonCatalogRepository } from "./json-catalog-repository";

const EXAMPLE_CATALOG = path.resolve("catalog.example", CATALOG_FILE_NAME);

let directory: string;

async function writeCatalog(content: unknown) {
  await writeFile(path.join(directory, CATALOG_FILE_NAME), JSON.stringify(content));
}

async function exampleCatalog() {
  return JSON.parse(await readFile(EXAMPLE_CATALOG, "utf8"));
}

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "catalog-"));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

describe("JsonCatalogRepository", () => {
  describe("con el catálogo de ejemplo del repositorio", () => {
    const repository = new JsonCatalogRepository(path.dirname(EXAMPLE_CATALOG));

    it("lee la empresa, la dependencia y el contrato", async () => {
      expect(await repository.findCompany("CEJ010101AAA")).toEqual(SAMPLE_COMPANY);
      expect(await repository.findAgency("ejemplo-obras")).toEqual(SAMPLE_AGENCY);
      expect(await repository.findContract("EJ-OBRA-001-2026")).toEqual(SAMPLE_CONTRACT);
    });

    it("lista los contratos de una empresa", async () => {
      expect(await repository.listContracts("CEJ010101AAA")).toEqual([SAMPLE_CONTRACT]);
      expect(await repository.listContracts("XXX")).toEqual([]);
    });

    it("devuelve null para lo que no existe", async () => {
      expect(await repository.findCompany("XXX")).toBeNull();
      expect(await repository.findAgency("xxx")).toBeNull();
      expect(await repository.findContract("XXX")).toBeNull();
    });
  });

  it("resuelve el logotipo relativo a la carpeta del catálogo", async () => {
    const catalog = await exampleCatalog();
    catalog.companies[0].design.logo = "logos/ejemplo.png";
    await writeCatalog(catalog);

    const company = await new JsonCatalogRepository(directory).findCompany("CEJ010101AAA");

    expect(company?.design.logoPath).toBe(path.join(directory, "logos", "ejemplo.png"));
  });

  it("aplica los valores por omisión de los campos opcionales", async () => {
    await writeCatalog({
      companies: [
        {
          rfc: "R",
          name: "N",
          legalName: "N, S.A.",
          design: { layout: "classic", primaryColor: "#000000" },
        },
      ],
      agencies: [{ id: "a", rfc: "R", recipientName: "N", payerName: "P" }],
      contracts: [
        {
          id: "C-1",
          companyRfc: "R",
          agencyId: "a",
          worksDescription: "OBRA",
          period: { from: "2026-01-01", to: "2026-01-31" },
        },
      ],
    });
    const repository = new JsonCatalogRepository(directory);

    expect(await repository.findCompany("R")).toMatchObject({
      address: null,
      bankAccount: null,
      legalRepresentative: null,
      design: { accentColors: [], logoPath: null },
    });
    expect(await repository.findAgency("a")).toMatchObject({
      address: null,
      contractorHeading: null,
      signatures: [],
      sanctionLabel: null,
      budgetKeyColumns: [],
    });
    expect(await repository.findContract("C-1")).toMatchObject({
      number: null,
      contractedAmount: null,
      signatures: null,
    });
  });

  it("falla con un error de configuración cuando no existe el archivo", async () => {
    await expect(new JsonCatalogRepository(directory).findCompany("X")).rejects.toBeInstanceOf(
      InvalidCatalogError,
    );
  });

  it("falla cuando el archivo no es JSON", async () => {
    await writeFile(path.join(directory, CATALOG_FILE_NAME), "{ no es json");
    await expect(new JsonCatalogRepository(directory).findCompany("X")).rejects.toThrow(
      /no es válido/,
    );
  });

  it("explica qué campos del catálogo son inválidos", async () => {
    const catalog = await exampleCatalog();
    catalog.companies[0].bankAccount.clabe = "123";
    catalog.companies[0].design.primaryColor = "azul";
    catalog.contracts[0].period = { from: "2026-12-31", to: "2026-01-01" };
    catalog.contracts[0].contractedAmount = "diez millones";
    await writeCatalog(catalog);

    const error = await new JsonCatalogRepository(directory)
      .findCompany("CEJ010101AAA")
      .catch((caught: Error) => caught);

    expect(error).toBeInstanceOf(InvalidCatalogError);
    expect((error as Error).message).toContain("companies.0.bankAccount.clabe: La CLABE tiene 18 dígitos");
    expect((error as Error).message).toContain("companies.0.design.primaryColor: Debe ser un color #rrggbb");
    expect((error as Error).message).toContain("contracts.0.period: La fecha inicial es posterior a la final");
    expect((error as Error).message).toContain("contracts.0.contractedAmount: Debe ser un importe como 1250.50");
  });
});
