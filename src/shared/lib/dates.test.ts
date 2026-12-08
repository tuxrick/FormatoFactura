import { describe, expect, it } from "vitest";
import { formatLongDate, formatTimestamp, isIsoDate } from "./dates";

describe("isIsoDate", () => {
  it.each(["2026-11-01", "2024-02-29", "2026-12-31"])("acepta %s", (value) => {
    expect(isIsoDate(value)).toBe(true);
  });

  it.each(["2026-02-29", "2026-13-01", "2026-00-10", "2026-04-31", "01/11/2026", "2026-1-1", ""])(
    "rechaza %s",
    (value) => {
      expect(isIsoDate(value)).toBe(false);
    },
  );
});

describe("formatLongDate", () => {
  it("escribe la fecha con el mes en letra", () => {
    expect(formatLongDate("2026-11-01")).toBe("01 DE NOVIEMBRE DE 2026");
    expect(formatLongDate("2026-01-31")).toBe("31 DE ENERO DE 2026");
  });

  it("rechaza una fecha inválida", () => {
    expect(() => formatLongDate("2026-02-30")).toThrow(RangeError);
  });
});

describe("formatTimestamp", () => {
  it("separa la fecha y la hora con un espacio", () => {
    expect(formatTimestamp("2026-12-02T10:12:35")).toBe("2026-12-02 10:12:35");
  });
});
