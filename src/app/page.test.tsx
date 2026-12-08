import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HomePage from "./page";

describe("HomePage", () => {
  it("muestra la pantalla para revisar y generar la factura", () => {
    render(<HomePage />);

    expect(screen.getByRole("heading", { level: 1, name: "Generar factura con formato" })).toBeDefined();
  });
});
