// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { EstimateRequest } from "@/modules/formats";
import { SAMPLE_PREVIEW } from "../../testing/document-fixtures";
import { FILE_NAME_HEADER, MISSING_FIELDS_HEADER } from "../../application/http-contract";
import { createDocumentHandlers, type DocumentHandlerDependencies } from "./document-handlers";

const REQUEST: EstimateRequest = {
  contractId: "C-1",
  unlistedContract: null,
  estimate: null,
  billedFront: null,
  sanctionAmount: 0,
  budgetKey: [],
  supplements: {},
};
const DRAFT = { ...REQUEST, contractId: null };

class SetupError extends Error {}

function setup(overrides: Partial<DocumentHandlerDependencies> = {}) {
  const deps = {
    parseDraft: vi.fn(() => ({ ok: true as const, draft: DRAFT })),
    parseRequest: vi.fn(() => ({ ok: true as const, request: REQUEST })),
    preview: vi.fn(async () => ({ ok: true as const, data: SAMPLE_PREVIEW })),
    create: vi.fn(async () => ({
      ok: true as const,
      fileName: "RFC_FA-1.pdf",
      content: new TextEncoder().encode("%PDF"),
      warnings: [],
      missing: ["issuer.bank" as const, "contract.number" as const],
    })),
    describeSetupError: vi.fn((error: unknown) => (error instanceof SetupError ? "Falta configurar" : null)),
    reportError: vi.fn(),
    ...overrides,
  };
  return { deps, handlers: createDocumentHandlers(deps) };
}

function post(body: unknown): Request {
  return new Request("http://localhost/api/documents", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("createDocumentHandlers", () => {
  describe("preview", () => {
    it("responde la vista previa del XML con los datos capturados", async () => {
      const { deps, handlers } = setup();

      const response = await handlers.preview(post({ xml: "<cfdi/>", request: { contractId: null } }));

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(SAMPLE_PREVIEW);
      expect(deps.parseDraft).toHaveBeenCalledWith({ contractId: null });
      expect(deps.preview).toHaveBeenCalledWith("<cfdi/>", DRAFT);
    });

    it("acepta el XML solo, sin datos capturados", async () => {
      const { deps, handlers } = setup();

      await handlers.preview(post({ xml: "<cfdi/>" }));

      expect(deps.parseDraft).toHaveBeenCalledWith({});
    });

    it.each([["no es json"], [{ request: {} }], [{ xml: 5 }], [null]])(
      "rechaza un cuerpo sin XML: %j",
      async (body) => {
        const { handlers } = setup();

        const response = await handlers.preview(post(body));

        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({
          error: "La solicitud debe traer el XML del CFDI y los datos de la factura.",
          problems: [],
        });
      },
    );

    it("lista los datos inválidos", async () => {
      const { handlers } = setup({ parseDraft: () => ({ ok: false, problems: ["estimate.number: inválido"] }) });

      const response = await handlers.preview(post({ xml: "<cfdi/>", request: {} }));

      expect(response.status).toBe(422);
      expect(await response.json()).toEqual({
        error: "Hay datos de la factura que no son válidos.",
        problems: ["estimate.number: inválido"],
      });
    });

    it("explica por qué no hay vista previa", async () => {
      const { handlers } = setup({
        preview: async () => ({ ok: false, failure: { step: "read", reason: "not-cfdi" } }),
      });

      const response = await handlers.preview(post({ xml: "<x/>" }));

      expect(response.status).toBe(422);
      expect(await response.json()).toEqual({ error: "El XML no es un CFDI.", problems: [] });
    });
  });

  describe("generate", () => {
    it("responde el PDF como descarga, con su nombre y lo que le falta", async () => {
      const { deps, handlers } = setup();

      const response = await handlers.generate(post({ xml: "<cfdi/>", request: { contractId: "C-1" } }));

      expect(response.status).toBe(200);
      expect(deps.create).toHaveBeenCalledWith("<cfdi/>", REQUEST);
      expect(response.headers.get("Content-Type")).toBe("application/pdf");
      expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="RFC_FA-1.pdf"');
      expect(response.headers.get(FILE_NAME_HEADER)).toBe("RFC_FA-1.pdf");
      expect(response.headers.get(MISSING_FIELDS_HEADER)).toBe("issuer.bank,contract.number");
      expect(new TextDecoder().decode(await response.arrayBuffer())).toBe("%PDF");
    });

    it("rechaza un cuerpo sin XML", async () => {
      const { handlers } = setup();

      expect((await handlers.generate(post({}))).status).toBe(400);
    });

    it("lista los datos inválidos", async () => {
      const { handlers } = setup({ parseRequest: () => ({ ok: false, problems: ["contractId: requerido"] }) });

      const response = await handlers.generate(post({ xml: "<cfdi/>", request: {} }));

      expect(response.status).toBe(422);
      expect(await response.json()).toMatchObject({ problems: ["contractId: requerido"] });
    });

    it("explica por qué no se generó el PDF", async () => {
      const { handlers } = setup({
        create: async () => ({ ok: false, failure: { step: "format", reason: "missing-estimate" } }),
      });

      const response = await handlers.generate(post({ xml: "<cfdi/>", request: {} }));

      expect(response.status).toBe(422);
      expect(await response.json()).toEqual({
        error: "Falta el número y el periodo de la estimación.",
        problems: [],
      });
    });
  });

  describe("cuando algo falla en el servidor", () => {
    it.each(["preview", "generate"] as const)(
      "%s explica un problema de configuración y lo registra",
      async (endpoint) => {
        const error = new SetupError("sin catálogo");
        const { deps, handlers } = setup({
          preview: vi.fn(async () => Promise.reject(error)),
          create: vi.fn(async () => Promise.reject(error)),
        });

        const response = await handlers[endpoint](post({ xml: "<xml />", request: REQUEST }));

        expect(response.status).toBe(503);
        expect(await response.json()).toEqual({ error: "Falta configurar", problems: [] });
        expect(deps.reportError).toHaveBeenCalledWith(error);
      },
    );

    it("responde un error genérico sin detalles para cualquier otra falla", async () => {
      const { handlers } = setup({ preview: vi.fn(async () => Promise.reject(new Error("/ruta/secreta"))) });

      const response = await handlers.preview(post({ xml: "<xml />" }));

      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ error: "El servidor no pudo procesar la factura.", problems: [] });
    });
  });
});
