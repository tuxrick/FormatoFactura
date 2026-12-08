// @vitest-environment node
import { readFile } from "node:fs/promises";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const EXAMPLE = path.resolve("catalog.example");

beforeEach(() => {
  vi.stubEnv("CATALOG_DIR", EXAMPLE);
});

describe("POST /api/documents/preview", () => {
  it("responde la vista previa del XML con el contrato que le corresponde", async () => {
    const xml = await readFile(path.join(EXAMPLE, "invoices", "sample-invoice.xml"), "utf8");

    const response = await POST(
      new Request("http://localhost/api/documents/preview", { method: "POST", body: JSON.stringify({ xml }) }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      company: { rfc: "CEJ010101AAA" },
      contractId: "EJ-OBRA-001-2026",
      blockers: ["missing-estimate"],
    });
  });

  it("rechaza un cuerpo sin XML", async () => {
    const response = await POST(new Request("http://localhost/api/documents/preview", { method: "POST", body: "{}" }));

    expect(response.status).toBe(400);
  });
});
