import { describe, expect, it } from "vitest";
import { isAbortError } from "./abort";

describe("isAbortError", () => {
  it("reconoce el DOMException de una operación cancelada", () => {
    expect(isAbortError(new DOMException("Aborted", "AbortError"))).toBe(true);
  });

  it("reconoce un Error con nombre AbortError", () => {
    expect(isAbortError(Object.assign(new Error("Aborted"), { name: "AbortError" }))).toBe(true);
  });

  it.each([
    ["otro error", new Error("boom")],
    ["un texto", "AbortError"],
    ["null", null],
    ["undefined", undefined],
  ])("no confunde %s con una cancelación", (_label, value) => {
    expect(isAbortError(value)).toBe(false);
  });
});
