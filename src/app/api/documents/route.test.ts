// @vitest-environment node
import { readFile } from "node:fs/promises";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const EXAMPLE = path.resolve("catalog.example");

beforeEach(() => {
  vi.stubEnv("CATALOG_DIR", EXAMPLE);
});

async function post(request: unknown): Promise<Response> {
  const xml = await readFile(path.join(EXAMPLE, "invoices", "sample-invoice.xml"), "utf8");
  return POST(new Request("http://localhost/api/documents", { method: "POST", body: JSON.stringify({ xml, request }) }));
}

describe("POST /api/documents", () => {
  it("responde el PDF como descarga sin guardar nada", async () => {
    const response = await post({ contractId: "EJ-OBRA-001-2026", estimate: { number: 1 } });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="CEJ010101AAA_FAC-101.pdf"');
    expect(new TextDecoder().decode((await response.arrayBuffer()).slice(0, 5))).toBe("%PDF-");
  });

  it("explica por qué no se generó", async () => {
    const response = await post({ contractId: "EJ-OBRA-001-2026" });

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "Falta el número y el periodo de la estimación.", problems: [] });
  });
});
