import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../../App";
import { sessionTokenKey } from "../../services/apiClient";

const carrito = [{ idProducto: 12, slug: "objeto", name: "Objeto de prueba", price: 10, quantity: 2 }];
const direccion = { idDireccion: 7, calle: "Los Olivos", numero: "15", comuna: "Prueba" };
const envio = { idMetodoEnvio: 3, nombre: "Despacho de prueba", costo: 2, requiereDireccion: true };
const cotizacion = { productos: [{ idProducto: 12, nombre: "Objeto de prueba", cantidad: 2,
  precioUnitario: 12, subtotal: 24 }], subtotal: 24, total: 26, envio, direccion, revisionPrecio: "a".repeat(64) };
const hal = (rel, items) => ({ _links: { self: { href: "/" } }, _embedded: { [rel]: items } });
const ok = (data) => ({ ok: true, json: async () => data });
const error = (status, codigo, detail) => ({ ok: false, status,
  headers: new Headers({ "content-type": "application/problem+json" }),
  json: async () => ({ codigo, detail }),
});
const pulsar = (name) => fireEvent.click(screen.getByRole("button", { name }));
const cambiar = (nombre, value) => fireEvent.change(screen.getByLabelText(nombre), { target: { value } });
const abrir = () => render(<MemoryRouter initialEntries={["/checkout"]}><App /></MemoryRouter>);

describe("Checkout conectado", () => {
  let direcciones, metodos, confirmar, cotizar, peticiones;
  beforeEach(() => {
    sessionStorage.setItem(sessionTokenKey, "jwt-prueba");
    localStorage.setItem("carrito", JSON.stringify(carrito));
    const propia = { idDireccion: 7, idComuna: 5, calle: "Los Olivos", numero: "15" };
    direcciones = [propia, { ...propia, idDireccion: 8, numero: "16" }];
    metodos = [envio];
    peticiones = [];
    cotizar = () => ok(cotizacion);
    confirmar = () => ok({ idVenta: 81, estado: "Pendiente", compra: cotizacion });
    spyOn(window, "fetch").and.callFake(async (url, opciones) => {
      const path = new URL(url).pathname;
      if (path.endsWith("/usuario/me")) return ok({ idUsuario: 21, nombreUsuario: "Prueba", rol: "Usuario", saldo: 0 });
      if (path.endsWith("/favorito")) return ok(hal("favoritoDTOList", []));
      if (path.endsWith("/comuna")) return ok(hal("comunaDTOList", [{ idComuna: 5, nombreComuna: "Prueba" }]));
      if (path.endsWith("/direccion")) return ok(hal("direccionDTOList", direcciones));
      if (path.endsWith("/metodos-envio")) return ok(hal("envioList", metodos));
      if (path.endsWith("/cotizacion")) return cotizar(JSON.parse(opciones.body));
      if (path.endsWith("/compra")) {
        peticiones.push({ body: JSON.parse(opciones.body), bearer: opciones.headers.Authorization });
        return confirmar();
      }
      if (path.endsWith("/catalogo")) return ok(hal("productoDTOList", []));
      throw new Error("Ruta simulada no prevista " + path);
    });
  });
  afterEach(() => {
    localStorage.removeItem("carrito");
    sessionStorage.clear();
  });

  async function seleccionar(id = "7") {
    await screen.findByRole("option", { name: /Despacho de prueba/ });
    cambiar("Método de envío", "3");
    await screen.findByRole("option", { name: "Los Olivos 15, Prueba" });
    cambiar("Dirección de entrega", id);
  }

  async function revisar() {
    pulsar("Revisar pedido");
    await screen.findByRole("button", { name: "Confirmar compra" });
  }

  it("carga métodos y direcciones, muestra cantidades y vacía tras confirmación real", async () => {
    let resolver;
    confirmar = () => new Promise((resolve) => { resolver = resolve; });
    abrir();
    expect(await screen.findByText("Objeto de prueba × 2")).toBeTruthy();
    await seleccionar();
    await revisar();
    expect(screen.getByText("$12 c/u")).toBeTruthy();
    const boton = screen.getByRole("button", { name: "Confirmar compra" });
    fireEvent.click(boton);
    fireEvent.click(boton);
    expect(peticiones.length).toBe(1);
    const [{ body, bearer }] = peticiones;
    expect(body).toEqual({
      idDireccion: 7, idMetodoEnvio: 3, productos: [{ idProducto: 12, cantidad: 2 }],
      revisionPrecio: cotizacion.revisionPrecio, claveIdempotencia: jasmine.any(String),
    });
    expect(bearer).toBe("Bearer jwt-prueba");
    expect(JSON.parse(localStorage.getItem("carrito")).length).toBe(1);
    resolver(ok({ idVenta: 81, estado: "Pendiente", compra: cotizacion }));
    await screen.findByText("Pedido #81 · Estado: Pendiente");
    expect(screen.getByText("Total registrado: $26")).toBeTruthy();
    await waitFor(() => {
      if (JSON.parse(localStorage.getItem("carrito")).length) throw new Error("El carrito sigue pendiente de vaciado");
    });
  });

  it("ofrece crear una dirección e informa si faltan métodos", async () => {
    direcciones = [];
    metodos = [];
    abrir();
    await screen.findByText("No hay métodos de envío disponibles.");
    expect(screen.getByRole("link", { name: "Agregar dirección" }).getAttribute("href")).toBe("/direcciones");
    expect(screen.getByRole("button", { name: "Revisar pedido" }).disabled).toBeTrue();
  });

  it("mantiene la clave si se pierde la respuesta y cambia la clave para otro intento", async () => {
    confirmar = () => Promise.reject(new Error("desconectado"));
    const vista = abrir();
    await seleccionar();
    await revisar();
    pulsar("Confirmar compra");
    await screen.findByText(/Tu carrito se conserva/);
    const clave = peticiones[0].body.claveIdempotencia;
    vista.unmount();
    abrir();
    await screen.findByRole("option", { name: /Despacho de prueba/ });
    pulsar("Reintentar confirmación");
    await screen.findByText(/Tu carrito se conserva/);
    expect(peticiones[1].body.claveIdempotencia).toBe(clave);
    cambiar("Dirección de entrega", "8");
    await revisar();
    pulsar("Confirmar compra");
    await screen.findByText(/Tu carrito se conserva/);
    expect(peticiones[2].body.claveIdempotencia).not.toBe(clave);
  });

  it("recupera la confirmación si el método y la dirección desaparecen después del envío", async () => {
    const vista = abrir();
    confirmar = () => Promise.reject(new Error("respuesta perdida"));
    await seleccionar();
    await revisar();
    pulsar("Confirmar compra");
    await screen.findByText(/Tu carrito se conserva/);
    const pedido = peticiones[0].body;
    vista.unmount();
    direcciones = [];
    metodos = [];
    confirmar = () => ok({ idVenta: 81, estado: "Pendiente", compra: cotizacion });
    abrir();
    await screen.findByText("No hay métodos de envío disponibles.");
    pulsar("Reintentar confirmación");
    await screen.findByText("Pedido #81 · Estado: Pendiente");
    expect(peticiones[1].body).toEqual(pedido);
  });

  [
    [404, "DIRECCION_INVALIDA", "Dirección inválida"],
    [409, "STOCK_INSUFICIENTE", "Stock insuficiente"],
    [409, "PRECIO_CAMBIO", "Cambió el precio"],
  ].forEach(([status, codigo, detalle]) => {
    it("conserva el carrito ante " + codigo, async () => {
      confirmar = () => error(status, codigo, detalle);
      abrir();
      await seleccionar();
      await revisar();
      pulsar("Confirmar compra");
      expect((await screen.findByRole("alert")).textContent).toContain(detalle);
      expect(screen.queryByText("Compra registrada")).toBeNull();
      expect(JSON.parse(localStorage.getItem("carrito")).length).toBe(1);
    });
  });

  it("retorna a login ante 401 y conserva el carrito", async () => {
    confirmar = () => error(401, "", "");
    abrir();
    await seleccionar();
    await revisar();
    pulsar("Confirmar compra");
    await screen.findByRole("button", { name: "ENTRAR" });
    expect(sessionStorage.getItem(sessionTokenKey)).toBeNull();
    expect(JSON.parse(localStorage.getItem("carrito")).length).toBe(1);
  });
});
