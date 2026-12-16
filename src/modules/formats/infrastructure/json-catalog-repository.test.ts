// @vitest-environment node
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAMPLE_AGENCY, SAMPLE_COMPANY, SAMPLE_CONTRACT } from "../testing/catalog-fixtures";
import { DirectoryCatalogFiles, type WritableCatalogFiles } from "./catalog-files";
import { CATALOG_FILE_NAME, copyCatalog, InvalidCatalogError, JsonCatalogRepository } from "./json-catalog-repository";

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
    const repository = new JsonCatalogRepository(new DirectoryCatalogFiles(path.dirname(EXAMPLE_CATALOG)));

    it("lee la empresa, la dependencia y el contrato", async () => {
      expect(await repository.findCompany("CEJ010101AAA")).toEqual(SAMPLE_COMPANY);
      expect(await repository.findAgency("ejemplo-obras")).toEqual(SAMPLE_AGENCY);
      expect(await repository.findContract("EJ-OBRA-001-2026")).toEqual(SAMPLE_CONTRACT);
    });

    it("lista los contratos de una empresa", async () => {
      expect(await repository.listContracts("CEJ010101AAA")).toEqual([SAMPLE_CONTRACT]);
      expect(await repository.listContracts("XXX")).toEqual([]);
    });

    it("lista las dependencias que facturan con un RFC", async () => {
      expect(await repository.listAgencies("GEJ020202BBB")).toEqual([SAMPLE_AGENCY]);
      expect(await repository.listAgencies("XXX")).toEqual([]);
    });

    it("devuelve null para lo que no existe", async () => {
      expect(await repository.findCompany("XXX")).toBeNull();
      expect(await repository.findAgency("xxx")).toBeNull();
      expect(await repository.findContract("XXX")).toBeNull();
    });
  });

  async function catalogWithLogo(logo: string) {
    const catalog = await exampleCatalog();
    catalog.companies[0].design.logo = logo;
    await writeCatalog(catalog);
    await mkdir(path.join(directory, "logos"), { recursive: true });
  }

  it("carga el logotipo relativo a la carpeta del catálogo, con su formato", async () => {
    await catalogWithLogo("logos/ejemplo.JPEG");
    await writeFile(path.join(directory, "logos", "ejemplo.JPEG"), "imagen");

    const company = await new JsonCatalogRepository(new DirectoryCatalogFiles(directory)).findCompany("CEJ010101AAA");

    expect(company?.design.logo).toEqual({ format: "jpg", data: new TextEncoder().encode("imagen") });
  });

  it("falla con un error de configuración si el logotipo no existe o no es PNG ni JPG", async () => {
    const repository = new JsonCatalogRepository(new DirectoryCatalogFiles(directory));

    await catalogWithLogo("logos/no-existe.png");
    await expect(repository.findCompany("CEJ010101AAA")).rejects.toThrow("No existe el archivo logos/no-existe.png");

    await catalogWithLogo("logos/ejemplo.svg");
    await expect(repository.findCompany("CEJ010101AAA")).rejects.toThrow("debe ser PNG o JPG");
  });

  it("explica por qué no pudo leer un archivo", async () => {
    const files = { location: "prueba", read: async () => Promise.reject(new Error("sin permiso")) };

    await expect(new JsonCatalogRepository(files).findAgency("x")).rejects.toThrow("catalog.json: sin permiso");
  });

  describe("copyCatalog", () => {
    function memoryTarget() {
      const written = new Map<string, Uint8Array>();
      const target: WritableCatalogFiles = {
        location: "memoria",
        read: async (name) => written.get(name) ?? null,
        write: async (name, data) => void written.set(name, data),
      };
      return { target, written };
    }

    it("copia los logotipos y al final el catálogo, cada archivo una vez", async () => {
      const catalog = await exampleCatalog();
      catalog.companies[0].design.logo = "logos/uno.png";
      catalog.companies.push({ ...catalog.companies[0], rfc: "OTRO010101AAA" });
      await writeCatalog(catalog);
      await mkdir(path.join(directory, "logos"));
      await writeFile(path.join(directory, "logos", "uno.png"), "png");
      const { target, written } = memoryTarget();

      const files = await copyCatalog(new DirectoryCatalogFiles(directory), target);

      expect(files).toEqual(["logos/uno.png", CATALOG_FILE_NAME]);
      expect([...written.keys()]).toEqual(files);
      expect(new TextDecoder().decode(written.get("logos/uno.png"))).toBe("png");
    });

    it("no copia nada si el catálogo tiene errores o le falta un logotipo", async () => {
      const { target, written } = memoryTarget();
      const catalog = await exampleCatalog();
      catalog.companies[0].design.logo = "logos/falta.png";
      await writeCatalog(catalog);

      await expect(copyCatalog(new DirectoryCatalogFiles(directory), target)).rejects.toThrow("logos/falta.png");

      catalog.companies[0].design.logo = "logos/logo.gif";
      await writeCatalog(catalog);
      await expect(copyCatalog(new DirectoryCatalogFiles(directory), target)).rejects.toThrow("debe ser PNG o JPG");

      await writeFile(path.join(directory, CATALOG_FILE_NAME), "{}");
      await expect(copyCatalog(new DirectoryCatalogFiles(directory), target)).rejects.toBeInstanceOf(
        InvalidCatalogError,
      );
      expect(written.size).toBe(0);
    });
  });

  it("aplica los valores por omisión de los campos opcionales", async () => {
    await writeCatalog({
      companies: [
        {
          rfc: "R",
          name: "N",
          legalName: "N, S.A.",
          design: { layout: "rounded", primaryColor: "#000000" },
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
        { id: "C-2", companyRfc: "R", agencyId: "a" },
      ],
    });
    const repository = new JsonCatalogRepository(new DirectoryCatalogFiles(directory));

    expect(await repository.findCompany("R")).toMatchObject({
      address: null,
      bankAccount: null,
      legalRepresentative: null,
      design: { layout: "rounded", accentColors: [], logo: null },
    });
    expect(await repository.findAgency("a")).toMatchObject({
      label: null,
      address: null,
      contractorHeading: null,
      signatures: [],
      sanctionLabel: null,
      budgetKeyColumns: [],
    });
    expect(await repository.findContract("C-2")).toMatchObject({ worksDescription: "", period: null });
    expect(await repository.findContract("C-1")).toMatchObject({
      number: null,
      contractedAmount: null,
      signatures: null,
    });
  });

  it("falla con un error de configuración cuando no existe el archivo", async () => {
    const lookup = new JsonCatalogRepository(new DirectoryCatalogFiles(directory)).findCompany("X");

    await expect(lookup).rejects.toBeInstanceOf(InvalidCatalogError);
    await expect(lookup).rejects.toThrow(`El catálogo en ${directory} no es válido:\n- No existe el archivo catalog.json`);
  });

  it("falla cuando el archivo no es JSON", async () => {
    await writeFile(path.join(directory, CATALOG_FILE_NAME), "{ no es json");
    await expect(new JsonCatalogRepository(new DirectoryCatalogFiles(directory)).findCompany("X")).rejects.toThrow(
      /no es válido/,
    );
  });

  it("explica qué campos del catálogo son inválidos", async () => {
    const catalog = await exampleCatalog();
    catalog.companies[0].bankAccount.clabe = "123";
    catalog.companies[0].design.primaryColor = "azul";
    catalog.companies[0].design.layout = "moderno";
    catalog.contracts[0].period = { from: "2026-12-31", to: "2026-01-01" };
    catalog.contracts[0].contractedAmount = "diez millones";
    await writeCatalog(catalog);

    const error = await new JsonCatalogRepository(new DirectoryCatalogFiles(directory))
      .findCompany("CEJ010101AAA")
      .catch((caught: Error) => caught);

    expect(error).toBeInstanceOf(InvalidCatalogError);
    expect((error as Error).message).toContain("companies.0.bankAccount.clabe: La CLABE tiene 18 dígitos");
    expect((error as Error).message).toContain("companies.0.design.primaryColor: Debe ser un color #rrggbb");
    expect((error as Error).message).toContain("companies.0.design.layout");
    expect((error as Error).message).toContain("contracts.0.period: La fecha inicial es posterior a la final");
    expect((error as Error).message).toContain("contracts.0.contractedAmount: Debe ser un importe como 1250.50");
  });
});
