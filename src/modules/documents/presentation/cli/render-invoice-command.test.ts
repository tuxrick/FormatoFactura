import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { EstimateRequest } from "@/modules/formats";
import type {
  CreateInvoiceDocumentResult,
  InspectInvoiceDocumentResult,
} from "../../application/create-invoice-document";
import { runRenderInvoiceCommand, USAGE, type RenderInvoiceCommandDependencies } from "./render-invoice-command";

const REQUEST: EstimateRequest = {
  contractId: "C-1",
  unlistedContract: null,
  estimate: null,
  billedFront: null,
  sanctionAmount: 0,
  budgetKey: [],
  supplements: {},
};
const PDF = new TextEncoder().encode("%PDF");
const ARGS = ["--xml", "factura.xml", "--request", "solicitud.json"];

function setup(overrides: Partial<RenderInvoiceCommandDependencies> = {}) {
  const files: Record<string, string> = {
    "factura.xml": "<cfdi/>",
    "solicitud.json": JSON.stringify({ contractId: "C-1" }),
  };
  const logs: string[] = [];
  const errors: string[] = [];
  const deps = {
    readText: vi.fn(async (file: string) => {
      if (!(file in files)) throw new Error("ENOENT");
      return files[file];
    }),
    writeFile: vi.fn(async () => {}),
    parseRequest: vi.fn(() => ({ ok: true as const, request: REQUEST })),
    createDocument: vi.fn(
      async (): Promise<CreateInvoiceDocumentResult> => ({
        ok: true,
        fileName: "RFC_FA-1.pdf",
        content: PDF,
        warnings: [],
        missing: [],
      }),
    ),
    inspectDocument: vi.fn(
      async (): Promise<InspectInvoiceDocumentResult> => ({ ok: true, missing: [], warnings: [] }),
    ),
    log: (line: string) => logs.push(line),
    error: (line: string) => errors.push(line),
    ...overrides,
  };
  return { deps, files, logs, errors };
}

describe("runRenderInvoiceCommand", () => {
  it("genera el PDF en .output y lo informa", async () => {
    const { deps, logs, errors } = setup();

    const code = await runRenderInvoiceCommand(ARGS, deps);

    expect(code).toBe(0);
    expect(deps.parseRequest).toHaveBeenCalledWith({ contractId: "C-1" });
    expect(deps.createDocument).toHaveBeenCalledWith("<cfdi/>", REQUEST, undefined);
    expect(deps.writeFile).toHaveBeenCalledWith(path.join(".output", "RFC_FA-1.pdf"), PDF);
    expect(logs).toEqual([`PDF generado: ${path.join(".output", "RFC_FA-1.pdf")}`]);
    expect(errors).toEqual([]);
  });

  it("usa la carpeta del catálogo y la de salida indicadas", async () => {
    const { deps } = setup();

    await runRenderInvoiceCommand([...ARGS, "--catalog", "mi-catalogo", "--out", "pdfs"], deps);

    expect(deps.createDocument).toHaveBeenCalledWith("<cfdi/>", REQUEST, "mi-catalogo");
    expect(deps.writeFile).toHaveBeenCalledWith(path.join("pdfs", "RFC_FA-1.pdf"), PDF);
  });

  it("muestra los avisos del documento", async () => {
    const { deps, logs } = setup({
      createDocument: async () => ({
        ok: true,
        fileName: "a.pdf",
        content: PDF,
        warnings: ["Revisar total"],
        missing: [],
      }),
    });

    await runRenderInvoiceCommand(ARGS, deps);

    expect(logs).toContain("Aviso: Revisar total");
  });

  it("al entregar el PDF dice qué datos faltan y cómo agregarlos", async () => {
    const { deps, logs } = setup({
      createDocument: async () => ({
        ok: true,
        fileName: "a.pdf",
        content: PDF,
        warnings: [],
        missing: ["issuer.address", "contract.number"],
      }),
    });

    expect(await runRenderInvoiceCommand(ARGS, deps)).toBe(0);
    expect(logs).toEqual([
      `PDF generado: ${path.join(".output", "a.pdf")}`,
      "Faltan datos que la factura no incluye:",
      '- Domicilio de la empresa → "supplements": { "issuer.address": "..." }',
      '- Número de contrato → "supplements": { "contract.number": "..." }',
      'Agrégalos en la solicitud, dentro de "supplements", y vuelve a generar el PDF.',
    ]);
  });

  describe("con --check", () => {
    const CHECK = [...ARGS, "--check", "--catalog", "cat"];

    it("revisa sin generar el PDF y lista lo que falta", async () => {
      const { deps, logs } = setup({
        inspectDocument: vi.fn(async () => ({
          ok: true as const,
          missing: ["issuer.clabe" as const],
          warnings: ["Revisar total"],
        })),
      });

      expect(await runRenderInvoiceCommand(CHECK, deps)).toBe(0);
      expect(deps.inspectDocument).toHaveBeenCalledWith("<cfdi/>", REQUEST, "cat");
      expect(deps.createDocument).not.toHaveBeenCalled();
      expect(deps.writeFile).not.toHaveBeenCalled();
      expect(logs).toEqual([
        "Aviso: Revisar total",
        "Faltan datos que la factura no incluye:",
        '- CLABE interbancaria (18 dígitos) → "supplements": { "issuer.clabe": "..." }',
        'Agrégalos en la solicitud, dentro de "supplements", y vuelve a generar el PDF.',
      ]);
    });

    it("confirma cuando no falta nada", async () => {
      const { deps, logs } = setup();

      expect(await runRenderInvoiceCommand(CHECK, deps)).toBe(0);
      expect(logs).toEqual(["La factura tiene todos los datos; ya se puede generar el PDF."]);
    });

    it("explica por qué la factura no se puede generar", async () => {
      const { deps, errors } = setup({
        inspectDocument: async () => ({ ok: false, failure: { step: "format", reason: "unknown-company" } }),
      });

      expect(await runRenderInvoiceCommand(CHECK, deps)).toBe(1);
      expect(errors).toEqual(["La factura no se puede generar: La empresa emisora no está en el catálogo."]);
    });
  });

  it.each([[[]], [["--xml", "factura.xml"]], [["--otra", "x"]]])(
    "muestra el uso cuando faltan argumentos: %j",
    async (args) => {
      const { deps, errors } = setup();

      expect(await runRenderInvoiceCommand(args, deps)).toBe(1);
      expect(errors).toEqual([USAGE]);
    },
  );

  it("informa cuando no puede leer un archivo", async () => {
    const { deps, errors } = setup();

    const code = await runRenderInvoiceCommand(["--xml", "no-existe.xml", "--request", "solicitud.json"], deps);

    expect(code).toBe(1);
    expect(errors).toEqual(["No se pudo leer el XML: no-existe.xml"]);
  });

  it("informa cuando la solicitud no es JSON", async () => {
    const { deps, files, errors } = setup();
    files["solicitud.json"] = "{ no";

    expect(await runRenderInvoiceCommand(ARGS, deps)).toBe(1);
    expect(errors).toEqual(["La solicitud no es un JSON válido: solicitud.json"]);
  });

  it("lista los errores de la solicitud", async () => {
    const { deps, errors } = setup({
      parseRequest: () => ({ ok: false, problems: ["contractId: requerido", "estimate.number: inválido"] }),
    });

    expect(await runRenderInvoiceCommand(ARGS, deps)).toBe(1);
    expect(errors).toEqual(["La solicitud tiene errores:\n- contractId: requerido\n- estimate.number: inválido"]);
  });

  it("explica por qué no se generó el PDF", async () => {
    const { deps, errors } = setup({
      createDocument: async () => ({ ok: false, failure: { step: "format", reason: "unknown-company" } }),
    });

    expect(await runRenderInvoiceCommand(ARGS, deps)).toBe(1);
    expect(errors).toEqual(["No se generó el PDF: La empresa emisora no está en el catálogo."]);
    expect(deps.writeFile).not.toHaveBeenCalled();
  });
});
