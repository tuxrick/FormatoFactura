// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { handleDirectUploadRequest } from "@/modules/uploads/server";
import { POST } from "./route";

vi.mock("@/modules/uploads/server", () => ({ handleDirectUploadRequest: vi.fn() }));

const handleRequest = vi.mocked(handleDirectUploadRequest);
const request = new Request("http://localhost/api/uploads/blob", { method: "POST", body: "{}" });

describe("POST /api/uploads/blob", () => {
  beforeEach(() => {
    handleRequest.mockReset();
  });

  it("responde 200 con lo que devuelve el módulo", async () => {
    handleRequest.mockResolvedValue({ clientToken: "token" });

    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ clientToken: "token" });
    expect(handleRequest).toHaveBeenCalledExactlyOnceWith(request);
  });

  it("responde 400 y registra el error cuando el módulo falla", async () => {
    const error = new Error("sin token");
    handleRequest.mockRejectedValue(error);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "unknown" });
    expect(log).toHaveBeenCalledWith(expect.any(String), error);
  });
});
