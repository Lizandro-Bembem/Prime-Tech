import { describe, expect, it } from "vitest";
import { safeNext } from "../lib/safe-next";

describe("safeNext", () => {
  it("mantém caminhos internos", () => {
    expect(safeNext("/conta")).toBe("/conta");
    expect(safeNext("/catalogo?q=fone#topo")).toBe("/catalogo?q=fone#topo");
  });

  it("bloqueia endereços externos", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "/\t/evil.com", "/\n/evil.com", "https://evil.com", "evil.com", "", null, 42]) {
      expect(safeNext(bad)).toBe("/conta");
    }
  });

  it("usa o destino padrão informado", () => {
    expect(safeNext("//evil.com", "/admin")).toBe("/admin");
  });
});
