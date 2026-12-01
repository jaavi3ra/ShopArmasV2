import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../../App";

const producto = {
  idProducto: 12,
  slug: "producto-de-prueba",
  nombreProducto: "Producto de prueba",
  descripcion: "Descripción del detalle",
  precio: 25000,
  puntosRp: 100,
  stock: 8,
  dano: 30,
  precisionArma: 45,
  alcance: 25,
};

function respuestaHal(productos) {
  return {
    _embedded: { productoDTOList: productos },
    _links: { self: { href: "/api/v1/catalogo" } },
  };
}

function abrir(ruta) {
  return render(<MemoryRouter initialEntries={[ruta]}><App /></MemoryRouter>);
}

describe("Catálogo REST", () => {
  beforeEach(() => {
    localStorage.removeItem("carrito");
    spyOn(window, "fetch").and.callFake(async (url) => ({
      ok: true,
      json: async () => url.endsWith("/12") ? producto : respuestaHal([producto]),
    }));
  });

  afterEach(() => localStorage.removeItem("carrito"));

  it("muestra la tarjeta y guarda el ID y el slug en el carrito", async () => {
    abrir("/home");
    expect(await screen.findByRole("heading", { name: producto.nombreProducto })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "AGREGAR" }));
    await waitFor(() => {
      const [item] = JSON.parse(localStorage.getItem("carrito"));
      expect(item).toEqual(jasmine.objectContaining({
        idProducto: 12, slug: producto.slug, id: producto.slug, quantity: 1,
      }));
    });
  });

  it("consolida el mismo ID con otro slug y conserva cantidad y enlace al recargar", async () => {
    localStorage.setItem("carrito", JSON.stringify([
      { id: "viejo", slug: "viejo", idProducto: "12", name: producto.nombreProducto, price: 25000, quantity: 2 },
      { id: "otro-viejo", slug: "otro-viejo", idProducto: 12, name: producto.nombreProducto, price: 25000, quantity: 3 },
      { id: producto.slug, slug: producto.slug, idProducto: 13, name: "Otro producto", price: 10, quantity: 4 },
      { id: "legado", name: "Entrada antigua", price: 20, quantity: 2 },
    ]));
    const vista = abrir("/home");
    fireEvent.click(await screen.findByRole("button", { name: "AGREGAR" }));
    fireEvent.click(screen.getByRole("button", { name: "AGREGAR" }));
    await waitFor(() => {
      const lineas = JSON.parse(localStorage.getItem("carrito"));
      expect(lineas.map(({ idProducto, quantity }) => [idProducto, quantity])).toEqual([[12, 7], [13, 4], [undefined, 2]]);
    });
    vista.unmount();
    window.fetch.and.resolveTo({ ok: true, json: async () => ({ _links: { self: {} } }) });
    abrir("/cart");
    expect(screen.getByRole("link", { name: producto.nombreProducto }).getAttribute("href")).toBe("/product/" + producto.slug);
    expect(screen.getByText("7")).toBeTruthy();
    expect(screen.getByText("Entrada antigua")).toBeTruthy();
    expect(screen.getByText("Otro producto")).toBeTruthy();
  });

  it("muestra el detalle al abrir el slug y consulta el ID numérico", async () => {
    abrir("/product/producto-de-prueba");
    expect(await screen.findByRole("heading", { name: producto.nombreProducto })).toBeTruthy();
    expect(screen.getByText(producto.descripcion)).toBeTruthy();
    expect(screen.getByText("Precisión")).toBeTruthy();
    expect(window.fetch.calls.mostRecent().args[0]).toMatch(/\/api\/v1\/catalogo\/12$/);
  });

  it("muestra un aviso si el slug no existe", async () => {
    abrir("/product/no-existe");
    expect(await screen.findByText(/Producto no encontrado/)).toBeTruthy();
    expect(window.fetch.calls.count()).toBe(1);
  });

  it("filtra las tarjetas por la categoría de su subcategoría y restaura Todos", async () => {
    const rifle = { ...producto, idProducto: 13, slug: "rifle-de-prueba", nombreProducto: "Rifle de prueba", idSubcategoria: 22 };
    window.fetch.and.callFake(async (url) => {
      const colecciones = {
        categoria: { categoriaDTOList: [{ idCategoria: 1, nombreCategoria: "Pistolas" }, { idCategoria: 2, nombreCategoria: "Rifles" }] },
        subcategoria: { subcategoriaDTOList: [{ idSubcategoria: 11, idCategoria: 1 }, { idSubcategoria: 22, idCategoria: 2 }] },
        catalogo: { productoDTOList: [{ ...producto, idSubcategoria: 11 }, rifle] },
      };
      return { ok: true, json: async () => ({ _links: { self: { href: url } }, _embedded: colecciones[url.split("/").pop()] }) };
    });

    abrir("/home");
    expect(await screen.findByRole("heading", { name: rifle.nombreProducto })).toBeTruthy();
    const filtro = await screen.findByRole("button", { name: "Rifles" });
    fireEvent.click(filtro);
    expect(filtro.getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByRole("heading", { name: producto.nombreProducto })).toBeNull();
    expect(screen.getByText("1 artículos en stock")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Todos" }));
    expect(screen.getByRole("heading", { name: producto.nombreProducto })).toBeTruthy();
    expect(screen.getByText("2 artículos en stock")).toBeTruthy();
  });


  it("muestra un catálogo vacío", async () => {
    window.fetch.and.resolveTo({ ok: true, json: async () => ({ _links: { self: { href: "/api/v1/catalogo" } } }) });
    abrir("/home");
    expect(await screen.findByText("No hay productos disponibles")).toBeTruthy();
  });

  it("muestra un error cuando el catálogo no responde", async () => {
    window.fetch.and.rejectWith(new Error("Error de conexión"));
    abrir("/home");
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});
