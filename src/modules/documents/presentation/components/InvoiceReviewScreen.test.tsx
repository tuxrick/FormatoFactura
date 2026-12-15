import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { InvoicePreviewData } from "@/modules/formats";
import type {
  DocumentService,
  GenerateResponse,
  PreviewResponse,
  RequestPayload,
} from "../../application/ports/document-service";
import { SAMPLE_PREVIEW } from "../../testing/document-fixtures";
import { InvoiceReviewScreen } from "./InvoiceReviewScreen";

const XML = "<cfdi:Comprobante/>";
const EMPTY_PAYLOAD: RequestPayload = {
  contractId: null,
  unlistedContract: null,
  estimate: null,
  billedFront: null,
  sanctionAmount: "0",
  budgetKey: [],
  supplements: {},
};

function withData(overrides: Partial<InvoicePreviewData>): PreviewResponse {
  return { ok: true, data: { ...SAMPLE_PREVIEW, ...overrides } };
}

function setup({
  preview = async () => ({ ok: true, data: SAMPLE_PREVIEW }),
  generate = async () => ({ ok: true, fileName: "RFC_FAC-101.pdf", content: new Blob(["%PDF"]), missing: [] }),
}: {
  preview?: (xml: string, payload: RequestPayload) => Promise<PreviewResponse>;
  generate?: (xml: string, payload: RequestPayload) => Promise<GenerateResponse>;
} = {}) {
  const service = { preview: vi.fn(preview), generate: vi.fn(generate) } satisfies DocumentService;
  const saveFile = vi.fn();
  const user = userEvent.setup({ applyAccept: false });
  render(<InvoiceReviewScreen service={service} saveFile={saveFile} />);
  return { service, saveFile, user };
}

async function chooseXml(user: ReturnType<typeof userEvent.setup>, name = "factura.xml") {
  await user.upload(screen.getByLabelText("Elegir XML"), new File([XML], name, { type: "text/xml" }));
}

function lastPayload(service: { preview: ReturnType<typeof vi.fn> }): RequestPayload {
  return service.preview.mock.calls.at(-1)?.[1];
}

describe("InvoiceReviewScreen", () => {
  it("lee el XML que se arrastra a la ventana", async () => {
    const { service } = setup();

    fireEvent.drop(window, {
      dataTransfer: { types: ["Files"], files: [new File([XML], "arrastrado.xml", { type: "text/xml" })] },
    });

    await waitFor(() => expect(service.preview).toHaveBeenCalledTimes(1));
    expect(service.preview.mock.calls[0][0]).toBe(XML);
  });

  it("pide el XML, dice que se puede arrastrar y que no se guarda", () => {
    setup();

    expect(screen.getByRole("heading", { level: 1, name: "Generar factura con formato" })).toBeDefined();
    expect(screen.getByText("Solo el XML del CFDI (versión 4.0). También puedes arrastrarlo a la ventana. El archivo no se guarda.")).toBeDefined();
  });

  it("rechaza un archivo que no es XML", async () => {
    const { service, user } = setup();

    await chooseXml(user, "factura.pdf");

    expect(screen.getByRole("alert").textContent).toBe("Elige un archivo .xml.");
    expect(service.preview).not.toHaveBeenCalled();
  });

  it("muestra la empresa, el contrato y cada dato antes y después", async () => {
    const { service, user } = setup();

    await chooseXml(user);

    expect(service.preview).toHaveBeenCalledWith(XML, EMPTY_PAYLOAD);
    expect(await screen.findByText("CONSTRUCTORA EJEMPLO · CEJ010101AAA")).toBeDefined();
    expect(screen.getByText("Sale del RFC emisor del XML.")).toBeDefined();
    expect(screen.getByText("factura.xml")).toBeDefined();
    const contract = screen.getByLabelText("Contrato") as HTMLSelectElement;
    expect(contract.value).toBe("EJ-OBRA-001-2026");
    expect([...contract.options].map((option) => option.textContent)).toEqual([
      "EJ-OBRA-001-2026 — GOBIERNO DE EJEMPLO / DIRECCIÓN DE OBRAS",
      "Sin número — GOBIERNO DE EJEMPLO / DIRECCIÓN DE OBRAS",
      "Otro contrato (no está en el catálogo)",
    ]);
    expect(screen.getByText("REHABILITACIÓN DE BANQUETAS.")).toBeDefined();

    const recipient = screen.getByRole("row", { name: /Cliente/ });
    expect(within(recipient).getByText("GOBIERNO DE EJEMPLO")).toBeDefined();
    expect(within(recipient).getByText("GOBIERNO DE EJEMPLO / DIRECCIÓN DE OBRAS")).toBeDefined();
    expect(within(recipient).getByText("Listo")).toBeDefined();
    expect(within(screen.getByRole("row", { name: /Banco/ })).getByText("Capturado")).toBeDefined();
    expect(within(screen.getByRole("row", { name: /CLABE/ })).getByText("Falta")).toBeDefined();
    expect(
      screen.getByText("La factura se generará sin: CLABE interbancaria. Puedes capturarlos en la tabla."),
    ).toBeDefined();
    expect((screen.getByRole("button", { name: "Generar PDF" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("explica por qué no puede revisar la factura", async () => {
    const { user } = setup({
      preview: async () => ({ ok: false, error: "La empresa emisora no está en el catálogo.", problems: ["a: b"] }),
    });

    await chooseXml(user);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("La empresa emisora no está en el catálogo.");
    expect(within(alert).getByText("a: b")).toBeDefined();
    expect(screen.getByLabelText("Elegir XML")).toBeDefined();
  });

  it("cambia de contrato y vuelve a mostrar la vista previa", async () => {
    const { service, user } = setup();
    await chooseXml(user);

    await user.selectOptions(await screen.findByLabelText("Contrato"), "ej-bacheo");

    expect(lastPayload(service).contractId).toBe("ej-bacheo");
  });

  describe("con un contrato que no está en el catálogo", () => {
    const UNLISTED = {
      number: "EJ-OBRA-051-2026",
      agencyId: null,
      worksDescription: "PASO PEATONAL DE EJEMPLO",
      period: { from: "2026-08-26", to: "2026-10-09" },
      contractedAmount: null,
    };
    const DETECTED = {
      ...SAMPLE_PREVIEW.detected,
      contractNumber: UNLISTED.number,
      worksDescription: UNLISTED.worksDescription,
      contractPeriod: UNLISTED.period,
    };

    /** The server answers with the unlisted contract the request describes, as it would. */
    function unlistedPreview(xml: string, payload: RequestPayload): Promise<PreviewResponse> {
      const described = payload.unlistedContract;
      if (payload.contractId !== null && described === null) return Promise.resolve(withData({ detected: DETECTED }));
      const draft = described
        ? { ...described, contractedAmount: described.contractedAmount ? 125050 : null }
        : UNLISTED;
      return Promise.resolve(
        withData({
          contractId: null,
          unlistedContract: draft,
          agency: { ...SAMPLE_PREVIEW.agency, id: draft.agencyId },
          blockers: draft.agencyId ? [] : ["missing-agency"],
          detected: DETECTED,
        }),
      );
    }

    it("muestra lo tomado del CFDI, pide la dependencia y no deja generar sin ella", async () => {
      const { service, user } = setup({ preview: unlistedPreview });
      await chooseXml(user);

      expect(((await screen.findByLabelText("Contrato")) as HTMLSelectElement).value).toBe("__unlisted__");
      expect(screen.getByText(/Este contrato no está en el catálogo/)).toBeDefined();
      expect((screen.getByLabelText(/^Número de contrato/) as HTMLInputElement).value).toBe(UNLISTED.number);
      expect((screen.getByLabelText(/^Obra/) as HTMLTextAreaElement).value).toBe(UNLISTED.worksDescription);
      expect((screen.getByLabelText(/^Periodo del contrato desde/) as HTMLInputElement).value).toBe("2026-08-26");
      expect(screen.getByText("Elige la dependencia del contrato.")).toBeDefined();
      expect((screen.getByRole("button", { name: "Generar PDF" }) as HTMLButtonElement).disabled).toBe(true);

      await user.selectOptions(screen.getByLabelText("Dependencia"), "ejemplo-obras");
      await user.type(screen.getByLabelText(/Importe contratado/), "1250.50");
      await user.tab();

      await waitFor(() =>
        expect(lastPayload(service)).toMatchObject({
          contractId: null,
          unlistedContract: { ...UNLISTED, agencyId: "ejemplo-obras", contractedAmount: "1250.50" },
        }),
      );
      expect((screen.getByRole("button", { name: "Generar PDF" }) as HTMLButtonElement).disabled).toBe(false);
      await user.click(screen.getByRole("button", { name: "Generar PDF" }));
      expect(service.generate.mock.calls[0][1]).toMatchObject({
        contractId: null,
        unlistedContract: { number: UNLISTED.number, agencyId: "ejemplo-obras" },
      });
    });

    it("avisa cuando la dependencia del cliente no está en el catálogo", async () => {
      const { user } = setup({
        preview: async (xml, payload) => {
          const response = await unlistedPreview(xml, payload);
          return response.ok ? { ...response, data: { ...response.data, agencies: [] } } : response;
        },
      });
      await chooseXml(user);

      expect(await screen.findByText(/El catálogo no tiene dependencias de este cliente/)).toBeDefined();
      expect(screen.queryByLabelText("Dependencia")).toBeNull();
    });

    it("pasa de un contrato del catálogo a otro contrato con lo que dice el CFDI, y vuelve", async () => {
      const { service, user } = setup({ preview: async () => withData({ detected: DETECTED }) });
      await chooseXml(user);

      await user.selectOptions(await screen.findByLabelText("Contrato"), "__unlisted__");
      expect(lastPayload(service)).toMatchObject({
        contractId: null,
        unlistedContract: { number: UNLISTED.number, worksDescription: UNLISTED.worksDescription, agencyId: null },
      });

      await user.selectOptions(screen.getByLabelText("Contrato"), "ej-bacheo");
      expect(lastPayload(service)).toMatchObject({ contractId: "ej-bacheo", unlistedContract: null });
    });
  });

  it("actualiza la vista previa con los datos de la estimación", async () => {
    const { service, user } = setup({
      preview: async () =>
        withData({ agency: { ...SAMPLE_PREVIEW.agency, budgetKeyColumns: ["AÑO"], sanctionLabel: "PENA CONVENCIONAL" } }),
    });
    await chooseXml(user);

    await user.type(await screen.findByLabelText(/Número de estimación/), "2");
    await user.type(screen.getByLabelText(/Frente facturado/), "FRENTE 02");
    await user.type(screen.getByLabelText(/PENA CONVENCIONAL/), "100.50");
    await user.type(screen.getByLabelText("AÑO"), "2026");
    await user.tab();
    const from = screen.getByLabelText("Periodo desde");
    await user.type(from, "2026-11-16");
    await user.type(screen.getByLabelText("Periodo hasta"), "2026-11-30");

    await waitFor(() =>
      expect(lastPayload(service)).toEqual({
        contractId: "EJ-OBRA-001-2026",
        unlistedContract: null,
        estimate: { number: "2", period: { from: "2026-11-16", to: "2026-11-30" } },
        billedFront: "FRENTE 02",
        sanctionAmount: "100.50",
        budgetKey: [["2026"]],
        supplements: {},
      }),
    );
  });

  it("agrega y quita renglones de la clave presupuestal", async () => {
    const { service, user } = setup({
      preview: async () => withData({ agency: { ...SAMPLE_PREVIEW.agency, budgetKeyColumns: ["AÑO", "PTDA"] } }),
    });
    await chooseXml(user);

    await user.type(await screen.findByLabelText("AÑO"), "2026");
    await user.type(screen.getByLabelText("PTDA"), "6141");
    await user.click(screen.getByRole("button", { name: "Agregar renglón" }));
    await user.type(screen.getByLabelText("PTDA (Renglón 2)"), "6152");
    await user.tab();

    await waitFor(() =>
      expect(lastPayload(service).budgetKey).toEqual([
        ["2026", "6141"],
        ["", "6152"],
      ]),
    );

    await user.click(screen.getByRole("button", { name: "Quitar renglón 2" }));
    await waitFor(() => expect(lastPayload(service).budgetKey).toEqual([["2026", "6141"]]));
    expect(screen.queryByRole("button", { name: /Quitar renglón/ })).toBeNull();
  });

  it("marca como opcionales solo la sanción y el frente facturado", async () => {
    const { user } = setup();
    await chooseXml(user);

    await screen.findByLabelText(/Número de estimación/);
    expect(screen.getByLabelText("Sanción (opcional)")).toBeDefined();
    expect(screen.getByLabelText("Frente facturado (opcional)")).toBeDefined();
    expect(screen.getAllByText("(opcional)")).toHaveLength(2);
  });

  it("deja capturar en la tabla lo que falta", async () => {
    const { service, user } = setup();
    await chooseXml(user);

    const clabe = await screen.findByRole("textbox", { name: "CLABE interbancaria" });
    expect(clabe.getAttribute("placeholder")).toBe("CLABE interbancaria (18 dígitos)");
    expect((screen.getByRole("textbox", { name: "Banco" }) as HTMLInputElement).value).toBe("");
    await user.type(clabe, "000000000000000002");
    await user.tab();

    expect(lastPayload(service).supplements).toEqual({ "issuer.clabe": "000000000000000002" });
  });

  it("no deja generar mientras falten datos de la solicitud y muestra los avisos", async () => {
    const { user } = setup({
      preview: async () =>
        withData({
          blockers: ["missing-estimate", "invalid-budget-key"],
          preview: { ...SAMPLE_PREVIEW.preview, warnings: ["Revisar el total."], missing: [] },
        }),
    });

    await chooseXml(user);

    expect(await screen.findByText("Captura el número de la estimación.")).toBeDefined();
    expect(screen.getByText("Captura todas las columnas del primer renglón de la clave presupuestal.")).toBeDefined();
    expect(screen.getByText("Revisar el total.")).toBeDefined();
    expect(screen.queryByText(/La factura se generará sin/)).toBeNull();
    expect((screen.getByRole("button", { name: "Generar PDF" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("muestra que está actualizando y conserva la vista previa si falla", async () => {
    let answer: (response: PreviewResponse) => void = () => {};
    const { service, user } = setup();
    await chooseXml(user);
    await screen.findByLabelText("Contrato");
    service.preview.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));

    await user.selectOptions(screen.getByLabelText("Contrato"), "ej-bacheo");

    expect(screen.getByRole("status").textContent).toBe("Actualizando…");
    expect((screen.getByRole("button", { name: "Generar PDF" }) as HTMLButtonElement).disabled).toBe(true);
    answer({ ok: false, error: "Hay datos de la factura que no son válidos.", problems: ["estimate.number: inválido"] });

    expect((await screen.findByRole("alert")).textContent).toContain("estimate.number: inválido");
    expect(screen.getByText("CONSTRUCTORA EJEMPLO · CEJ010101AAA")).toBeDefined();
  });

  it("genera el PDF, lo descarga y dice qué no incluye", async () => {
    const content = new Blob(["%PDF"]);
    const { service, saveFile, user } = setup({
      generate: async () => ({ ok: true, fileName: "RFC_FAC-101.pdf", content, missing: ["issuer.clabe"] }),
    });
    await chooseXml(user);

    await user.click(await screen.findByRole("button", { name: "Generar PDF" }));

    expect(service.generate).toHaveBeenCalledWith(XML, { ...EMPTY_PAYLOAD, contractId: "EJ-OBRA-001-2026" });
    expect(saveFile).toHaveBeenCalledWith(content, "RFC_FAC-101.pdf");
    expect((await screen.findByRole("status")).textContent).toBe(
      "Se descargó RFC_FAC-101.pdf. No incluye: CLABE interbancaria.",
    );

    await user.type(screen.getByLabelText(/Frente facturado/), "X");
    expect(screen.queryByText(/Se descargó/)).toBeNull();
  });

  it("dice que se descargó sin mencionar faltantes cuando no hay", async () => {
    const { user } = setup();
    await chooseXml(user);

    await user.click(await screen.findByRole("button", { name: "Generar PDF" }));

    expect((await screen.findByRole("status")).textContent).toBe("Se descargó RFC_FAC-101.pdf.");
  });

  it("explica por qué no se generó el PDF", async () => {
    const { saveFile, user } = setup({
      generate: async () => ({ ok: false, error: "Falta el número y el periodo de la estimación.", problems: [] }),
    });
    await chooseXml(user);

    await user.click(await screen.findByRole("button", { name: "Generar PDF" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Falta el número y el periodo de la estimación.");
    expect(saveFile).not.toHaveBeenCalled();
  });

  it("no pide datos de estimación en una nota de crédito", async () => {
    const { user } = setup({
      preview: async () => withData({ invoice: { ...SAMPLE_PREVIEW.invoice, kind: "credit-note", seriesFolio: "" } }),
    });

    await chooseXml(user);

    expect(await screen.findByText(/11111111-2222-3333-4444-555555555555/)).toBeDefined();
    expect(screen.queryByText("Datos de la estimación")).toBeNull();
  });

  it("vuelve a pedir el XML con Cambiar XML", async () => {
    const { user } = setup();
    await chooseXml(user);

    await user.click(await screen.findByRole("button", { name: "Cambiar XML" }));

    expect(screen.getByLabelText("Elegir XML")).toBeDefined();
  });

  it("ignora una vista previa que llega después de cambiar de XML", async () => {
    let answer: (response: PreviewResponse) => void = () => {};
    const { service, user } = setup();
    await chooseXml(user);
    await screen.findByLabelText("Contrato");
    service.preview.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));

    await user.selectOptions(screen.getByLabelText("Contrato"), "ej-bacheo");
    await user.click(screen.getByRole("button", { name: "Cambiar XML" }));
    answer({ ok: true, data: SAMPLE_PREVIEW });

    await waitFor(() => expect(screen.getByLabelText("Elegir XML")).toBeDefined());
    expect(screen.queryByLabelText("Contrato")).toBeNull();
  });

  describe("con lo detectado en el CFDI", () => {
    const DETECTED = {
      estimateNumber: "2",
      estimatePeriod: { from: "2026-11-16", to: "2026-11-30" },
      contractPeriod: null,
      contractNumber: null,
      worksDescription: null,
      workFronts: ["10-001 COLONIA UNO", "10-002 COLONIA DOS"],
    };

    it("prellena la estimación, lo marca como detectado y actualiza la vista previa", async () => {
      const { service, user } = setup({ preview: async () => withData({ detected: DETECTED }) });

      await chooseXml(user);

      await waitFor(() => expect(service.preview).toHaveBeenCalledTimes(2));
      expect(lastPayload(service).estimate).toEqual({ number: "2", period: { from: "2026-11-16", to: "2026-11-30" } });
      expect((screen.getByLabelText(/Número de estimación/) as HTMLInputElement).value).toBe("2");
      expect(screen.getAllByText("Detectado en el CFDI.")).toHaveLength(3);
      expect(
        screen.getByText("El CFDI menciona 2 lugares de la obra; escribe o elige el que se factura."),
      ).toBeDefined();
      const front = screen.getByLabelText(/Frente facturado/);
      expect(front.getAttribute("list")).toBe("work-fronts");
      expect([...document.querySelectorAll("#work-fronts option")].map((option) => option.getAttribute("value"))).toEqual(
        DETECTED.workFronts,
      );

      await user.clear(screen.getByLabelText(/Número de estimación/));
      expect(screen.getAllByText("Detectado en el CFDI.")).toHaveLength(2);
    });

    it("marca el frente cuando el CFDI menciona uno solo", async () => {
      const { user } = setup({
        preview: async () => withData({ detected: { ...DETECTED, workFronts: ["10-001 COLONIA UNO"] } }),
      });

      await chooseXml(user);

      await waitFor(() =>
        expect((screen.getByLabelText(/Frente facturado/) as HTMLInputElement).value).toBe("10-001 COLONIA UNO"),
      );
      expect(screen.getAllByText("Detectado en el CFDI.")).toHaveLength(4);
    });

    it("no prellena nada en una nota de crédito", async () => {
      const { service, user } = setup({
        preview: async () =>
          withData({ detected: DETECTED, invoice: { ...SAMPLE_PREVIEW.invoice, kind: "credit-note" } }),
      });

      await chooseXml(user);

      await screen.findByLabelText("Contrato");
      expect(service.preview).toHaveBeenCalledTimes(1);
    });
  });
});
