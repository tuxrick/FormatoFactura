import { describe, expect, it, vi } from "vitest";
import { DOCUMENT_ENDPOINTS, FILE_NAME_HEADER, MISSING_FIELDS_HEADER } from "../application/http-contract";
import type { RequestPayload } from "../application/ports/document-service";
import { SAMPLE_PREVIEW } from "../testing/document-fixtures";
import { HttpDocumentService } from "./http-document-service";

const PAYLOAD: RequestPayload = {
  contractId: null,
  unlistedContract: null,
  estimate: null,
  billedFront: null,
  sanctionAmount: "0",
  budgetKey: [],
  supplements: {},
};

function serviceAnswering(response: Response | Error) {
  const fetcher = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  return { fetcher, service: new HttpDocumentService(fetcher as unknown as typeof fetch) };
}

describe("HttpDocumentService", () => {
  it("pide la vista previa mandando el XML y la solicitud", async () => {
    const { fetcher, service } = serviceAnswering(Response.json(SAMPLE_PREVIEW));

    const result = await service.preview("<cfdi/>", PAYLOAD);

    expect(result).toEqual({ ok: true, data: SAMPLE_PREVIEW });
    expect(fetcher).toHaveBeenCalledWith(DOCUMENT_ENDPOINTS.preview, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ xml: "<cfdi/>", request: PAYLOAD }),
    });
  });

  it("devuelve el error y los problemas que explica el servidor", async () => {
    const { service } = serviceAnswering(
      Response.json({ error: "Hay datos inválidos.", problems: ["estimate.number: inválido"] }, { status: 422 }),
    );

    expect(await service.preview("<cfdi/>", PAYLOAD)).toEqual({
      ok: false,
      error: "Hay datos inválidos.",
      problems: ["estimate.number: inválido"],
    });
  });

  it("da un error genérico cuando la respuesta no lo explica", async () => {
    const { service } = serviceAnswering(new Response("<html>500</html>", { status: 500 }));
    const withoutProblems = serviceAnswering(Response.json({ error: "Falla." }, { status: 422 })).service;

    expect(await service.preview("<cfdi/>", PAYLOAD)).toEqual({
      ok: false,
      error: "El servidor no pudo procesar la factura.",
      problems: [],
    });
    expect(await withoutProblems.preview("<cfdi/>", PAYLOAD)).toEqual({ ok: false, error: "Falla.", problems: [] });
  });

  it("avisa cuando no hay conexión", async () => {
    const { service } = serviceAnswering(new TypeError("Failed to fetch"));

    expect(await service.preview("<cfdi/>", PAYLOAD)).toMatchObject({ ok: false, problems: [] });
    expect(await service.generate("<cfdi/>", PAYLOAD)).toEqual({
      ok: false,
      error: "No se pudo conectar con el servidor. Intenta de nuevo.",
      problems: [],
    });
  });

  it("recibe el PDF con su nombre y los datos que no incluye", async () => {
    const { fetcher, service } = serviceAnswering(
      new Response("%PDF", {
        headers: { [FILE_NAME_HEADER]: "RFC_FA-1.pdf", [MISSING_FIELDS_HEADER]: "issuer.bank,desconocido,contract.number" },
      }),
    );

    const result = await service.generate("<cfdi/>", PAYLOAD);

    expect(fetcher).toHaveBeenCalledWith(DOCUMENT_ENDPOINTS.generate, expect.objectContaining({ method: "POST" }));
    expect(result).toMatchObject({ ok: true, fileName: "RFC_FA-1.pdf", missing: ["issuer.bank", "contract.number"] });
    if (result.ok) expect(await result.content.text()).toBe("%PDF");
  });

  it("usa un nombre por omisión y ningún faltante si no vienen los encabezados", async () => {
    const { service } = serviceAnswering(new Response("%PDF"));

    expect(await service.generate("<cfdi/>", PAYLOAD)).toMatchObject({ ok: true, fileName: "factura.pdf", missing: [] });
  });

  it("devuelve el error cuando no se pudo generar", async () => {
    const { service } = serviceAnswering(Response.json({ error: "Sin contrato.", problems: [] }, { status: 422 }));

    expect(await service.generate("<cfdi/>", PAYLOAD)).toEqual({ ok: false, error: "Sin contrato.", problems: [] });
  });

  it("usa fetch del navegador por omisión", async () => {
    const fetchSpy = vi.fn(async () => Response.json(SAMPLE_PREVIEW));
    vi.stubGlobal("fetch", fetchSpy);

    await new HttpDocumentService().preview("<cfdi/>", PAYLOAD);

    expect(fetchSpy).toHaveBeenCalledOnce();
  });
});
