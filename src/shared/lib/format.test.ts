import { describe, expect, it } from "vitest";
import { formatFileSize, pluralize } from "./format";

describe("formatFileSize", () => {
  it.each([
    [0, "1 KB"],
    [500, "1 KB"],
    [1024, "1 KB"],
    [180_000, "176 KB"],
    [1024 * 1024 - 1, "1,024 KB"],
    [1024 * 1024, "1.0 MB"],
    [3_400_000, "3.2 MB"],
    [25 * 1024 * 1024, "25.0 MB"],
  ])("da formato a %d bytes como %s", (bytes, expected) => {
    expect(formatFileSize(bytes)).toBe(expected);
  });
});

describe("pluralize", () => {
  it("usa el singular para uno", () => {
    expect(pluralize(1, "subido", "subidos")).toBe("1 subido");
  });

  it.each([0, 2, 15])("usa el plural para %d", (count) => {
    expect(pluralize(count, "subido", "subidos")).toBe(`${count} subidos`);
  });
});
