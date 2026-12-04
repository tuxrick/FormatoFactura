import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppHeader } from "./AppHeader";

describe("AppHeader", () => {
  it("muestra el nombre del producto en el encabezado de la página", () => {
    render(<AppHeader />);

    expect(screen.getByRole("banner").textContent).toBe("FormatoFactura");
  });
});
