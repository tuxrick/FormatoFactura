import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppHeader } from "./AppHeader";

describe("AppHeader", () => {
  it("muestra la marca de Grupo PDC y el nombre del producto", () => {
    render(<AppHeader />);

    const banner = screen.getByRole("banner");
    expect(banner.textContent).toBe("GRUPO PDCFormato de facturas");
    expect(banner.querySelector("svg path")).not.toBeNull();
  });
});
