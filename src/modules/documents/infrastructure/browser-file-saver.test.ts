import { describe, expect, it, vi } from "vitest";
import { saveFileInBrowser } from "./browser-file-saver";

describe("saveFileInBrowser", () => {
  it("descarga el archivo con su nombre y libera la memoria", () => {
    const createObjectURL = vi.fn(() => "blob:factura");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe("RFC_FA-1.pdf");
      expect(this.getAttribute("href")).toBe("blob:factura");
    });
    const content = new Blob(["%PDF"]);

    saveFileInBrowser(content, "RFC_FA-1.pdf");

    expect(createObjectURL).toHaveBeenCalledWith(content);
    expect(click).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:factura");
    expect(document.querySelector("a")).toBeNull();
  });
});
