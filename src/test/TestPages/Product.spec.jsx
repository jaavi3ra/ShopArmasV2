import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { Product } from "../../pages/product";

describe("Product", () => {
  it("muestra productos relacionados del catálogo", async () => {
    const primero = { idProducto: 12, slug: "primero", nombreProducto: "Primero", precio: 1 };
    const segundo = { idProducto: 13, slug: "segundo", nombreProducto: "Segundo", precio: 2 };
    spyOn(window, "fetch").and.callFake(async (url) => ({
      ok: true,
      json: async () => url.endsWith("/12") ? primero : {
        _embedded: { productoDTOList: [primero, segundo] },
        _links: { self: { href: "/api/v1/catalogo" } },
      },
    }));

    render(
      <MemoryRouter initialEntries={["/product/primero"]}>
        <Routes><Route path="/product/:id" element={<Product />} /></Routes>
      </MemoryRouter>
    );

    const relacionado = await screen.findByRole("link", { name: /Segundo/ });
    expect(relacionado.getAttribute("href")).toBe("/product/segundo");
  });
});
