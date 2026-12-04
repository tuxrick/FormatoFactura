import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFile } from "@/shared/testing/create-file";
import { UploadFailure } from "../domain/upload-failure";
import { UPLOAD_ENDPOINTS } from "./endpoints";
import { LocalRouteFileUploader } from "./local-route-file-uploader";

/** Minimal XMLHttpRequest the test drives by hand. */
class FakeXMLHttpRequest {
  static last: FakeXMLHttpRequest;

  readonly upload = new EventTarget();
  private readonly events = new EventTarget();
  method = "";
  url = "";
  body: FormData | null = null;
  status = 0;
  responseText = "";
  aborted = false;

  constructor() {
    FakeXMLHttpRequest.last = this;
  }

  addEventListener(type: string, listener: EventListener) {
    this.events.addEventListener(type, listener);
  }

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }

  send(body: FormData) {
    this.body = body;
  }

  abort() {
    this.aborted = true;
    this.events.dispatchEvent(new Event("abort"));
  }

  respond(status: number, responseText = "") {
    this.status = status;
    this.responseText = responseText;
    this.events.dispatchEvent(new Event("load"));
  }

  failNetwork() {
    this.events.dispatchEvent(new Event("error"));
  }

  reportProgress(loaded: number, total: number, lengthComputable = true) {
    this.upload.dispatchEvent(
      Object.assign(new Event("progress"), { loaded, total, lengthComputable }),
    );
  }
}

function startUpload() {
  const onProgress = vi.fn();
  const controller = new AbortController();
  const file = createFile("factura.pdf");
  const promise = new LocalRouteFileUploader().upload(file, {
    onProgress,
    signal: controller.signal,
  });
  return { promise, onProgress, controller, file, request: FakeXMLHttpRequest.last };
}

describe("LocalRouteFileUploader", () => {
  beforeEach(() => {
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);
  });

  it("envía el archivo por POST a la ruta local", async () => {
    const { promise, request, file } = startUpload();
    request.respond(200, "{}");
    await promise;

    expect(request.method).toBe("POST");
    expect(request.url).toBe(UPLOAD_ENDPOINTS.local);
    expect(request.body?.get("file")).toBe(file);
  });

  it("se resuelve cuando el servidor responde con éxito", async () => {
    const { promise, request } = startUpload();
    request.respond(201);

    await expect(promise).resolves.toBeUndefined();
  });

  it("informa el avance como porcentaje", async () => {
    const { promise, request, onProgress } = startUpload();
    request.reportProgress(250, 1000);
    request.reportProgress(1000, 1000);
    request.respond(200);
    await promise;

    expect(onProgress.mock.calls).toEqual([[25], [100]]);
  });

  it("ignora el avance cuando no se conoce el total", async () => {
    const { promise, request, onProgress } = startUpload();
    request.reportProgress(250, 0, false);
    request.respond(200);
    await promise;

    expect(onProgress).not.toHaveBeenCalled();
  });

  it("falla con el motivo que devuelve el servidor", async () => {
    const { promise, request } = startUpload();
    request.respond(422, JSON.stringify({ error: "too-large" }));

    await expect(promise).rejects.toEqual(new UploadFailure("too-large"));
    await expect(promise).rejects.toHaveProperty("reason", "too-large");
  });

  it.each([
    ["no es JSON", "<html>Error</html>"],
    ["no trae el campo error", JSON.stringify({ message: "boom" })],
    ["trae un motivo desconocido", JSON.stringify({ error: "boom" })],
  ])("falla con unknown si la respuesta de error %s", async (_label, responseText) => {
    const { promise, request } = startUpload();
    request.respond(500, responseText);

    await expect(promise).rejects.toHaveProperty("reason", "unknown");
  });

  it("falla con network-error si no hay conexión", async () => {
    const { promise, request } = startUpload();
    request.failNetwork();

    await expect(promise).rejects.toHaveProperty("reason", "network-error");
  });

  it("cancela la petición y falla con AbortError cuando se aborta la señal", async () => {
    const { promise, request, controller } = startUpload();
    controller.abort();

    await expect(promise).rejects.toHaveProperty("name", "AbortError");
    expect(request.aborted).toBe(true);
  });
});
