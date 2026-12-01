import React, { StrictMode } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../../App";
import { sessionTokenKey } from "../../services/apiClient";

const path = "/api/v1/favorito";
const tokenA = "token-prueba-a";
const tokenB = "token-prueba-b";
const item = { idUsuario: 7, idProducto: 22, fechaAgregado: null };
const product = {
  idProducto: 22, slug: "producto-stash", nombreProducto: "Producto Stash",
  precio: 12500, puntosRp: 40, stock: 5, dano: 40, precisionArma: 30, alcance: 20,
};
const hal = (key, values) => ({
  _links: { self: { href: "/" } },
  ...(values.length && { _embedded: { [key]: values } }),
});
const response = (body, status = 200) => ({
  ok: status < 400, status, json: jasmine.createSpy("json").and.resolveTo(body),
});

function deferred() {
  let resolve;
  const promise = new Promise((complete) => { resolve = complete; });
  return { promise, resolve };
}

function open(route, token, strict = false) {
  if (token) sessionStorage.setItem(sessionTokenKey, token);
  const app = <MemoryRouter initialEntries={[route]}><App /></MemoryRouter>;
  return render(strict ? <StrictMode>{app}</StrictMode> : app);
}

function clickButton(name) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function clickLink(name) {
  fireEvent.click(screen.getByRole("link", { name }));
}

function signIn() {
  fireEvent.change(screen.getByPlaceholderText("usuario@email.com"), { target: { value: "b@example.test" } });
  fireEvent.change(screen.getByPlaceholderText("Tu contraseña"), { target: { value: "prueba-local" } });
  clickButton("ENTRAR");
}

const addLabel = "Agregar Producto Stash a favoritos";
const removeLabel = "Quitar Producto Stash de favoritos";

async function buttonReady(label) {
  return waitFor(() => {
    const button = screen.getByRole("button", { name: label });
    if (button.disabled) throw new Error("El botón de favoritos aún está deshabilitado.");
    return button;
  });
}

describe("Favoritos en React", () => {
  let fetchMock;
  let favorites;
  let post;
  let remove;
  let list;

  function calls(method) {
    return fetchMock.calls.allArgs().filter(([url, options]) =>
      url.includes(path) && (options.method || "GET") === method,
    );
  }

  beforeEach(() => {
    sessionStorage.removeItem(sessionTokenKey);
    localStorage.removeItem("carrito");
    favorites = [];
    list = () => response(hal("favoritoDTOList", favorites));
    post = () => response(item);
    remove = () => response(undefined, 204);
    fetchMock = spyOn(window, "fetch").and.callFake(async (url, options) => {
      const bearer = options.headers.Authorization;
      if (url.endsWith("/usuario/me")) {
        const isB = bearer === "Bearer " + tokenB;
        return response({ idUsuario: isB ? 8 : 7, nombreUsuario: isB ? "Cuenta B" : "Cuenta A", rol: "Usuario", saldo: 0 });
      }
      if (url.endsWith("/login")) return response({ accessToken: tokenB, tokenType: "Bearer" });
      if (url.endsWith(path) && options.method === "POST") return post();
      if (url.endsWith(path)) return list(bearer);
      if (url.includes(path) && options.method === "DELETE") return remove();
      if (url.endsWith("/catalogo/22")) return response(product);
      return response(hal("productoDTOList", [product]));
    });
  });

  afterEach(() => {
    sessionStorage.removeItem(sessionTokenKey);
    localStorage.removeItem("carrito");
  });

  it("interpreta HAL vacío y consulta una vez por sesión incluso en StrictMode", async () => {
    open("/stash", tokenA, true);
    expect(await screen.findByText("Aún no tienes favoritos.")).toBeTruthy();
    expect(calls("GET").length).toBe(1);
    expect(calls("GET")[0][1].headers.Authorization).toBe("Bearer " + tokenA);
  });

  it("sincroniza el alta desde la tarjeta con detalle y Stash sin otra consulta de favoritos", async () => {
    open("/home", tokenA);
    const heart = await buttonReady(addLabel);
    heart.scrollIntoView({ block: "center" });
    const { left, top, width, height } = heart.getBoundingClientRect();
    const target = document.elementFromPoint(left + width / 2, top + height / 2);
    expect(heart.contains(target)).toBeTrue();
    fireEvent.click(target);

    const selected = await buttonReady(removeLabel);
    expect(selected.getAttribute("aria-pressed")).toBe("true");
    expect(JSON.parse(calls("POST")[0][1].body)).toEqual({ idProducto: 22 });
    fireEvent.click(screen.getAllByRole("link", { name: "Ver Producto Stash" })[0]);
    await buttonReady(removeLabel);
    clickLink("FAVORITOS");
    await buttonReady(removeLabel);
    expect(calls("GET").length).toBe(1);
  });

  it("permite dar de alta desde la ficha y ver el resultado en Stash", async () => {
    open("/product/producto-stash", tokenA);
    fireEvent.click(await buttonReady(addLabel));
    await buttonReady(removeLabel);
    clickLink("FAVORITOS");
    const heading = await screen.findByRole("heading", { name: "Producto Stash" });
    expect(heading.closest(".product-grid .product-card")).toBeTruthy();
    clickButton("AGREGAR");
    expect(JSON.parse(localStorage.getItem("carrito"))[0].quantity).toBe(1);
    expect(calls("POST").length).toBe(1);
  });

  it("lee HAL con elementos, elimina desde Stash y acepta DELETE 204 sin JSON", async () => {
    favorites = [item];
    const deleted = response(undefined, 204);
    remove = () => deleted;
    open("/stash", tokenA);
    fireEvent.click(await buttonReady(removeLabel));
    expect(await screen.findByText("Aún no tienes favoritos.")).toBeTruthy();
    clickLink("SHOP");
    await buttonReady(addLabel);
    expect(calls("DELETE")[0][0]).toMatch(/\/usuario\/7\/producto\/22$/);
    expect(deleted.json).not.toHaveBeenCalled();
  });

  it("muestra y permite quitar un producto ausente del catálogo", async () => {
    favorites = [{ ...item, idProducto: 99 }];
    open("/stash", tokenA);
    expect(await screen.findByText("Producto no disponible")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /producto 99/i })).toBeNull();
    clickButton("Quitar producto 99 de favoritos");
    expect(await screen.findByText("Aún no tienes favoritos.")).toBeTruthy();
    expect(calls("DELETE").length).toBe(1);
  });

  it("bloquea el doble clic durante el alta y revierte un fallo de red", async () => {
    const pending = deferred();
    post = () => pending.promise;
    open("/home", tokenA);
    const button = await buttonReady(addLabel);
    fireEvent.click(button);
    fireEvent.click(button);
    expect(calls("POST").length).toBe(1);
    expect(screen.getByRole("button", { name: removeLabel }).getAttribute("aria-busy")).toBe("true");
    await act(async () => { pending.resolve(Promise.reject(new Error("offline"))); });
    expect(await screen.findByText(/No se pudo actualizar el favorito/)).toBeTruthy();
    expect((await buttonReady(addLabel)).getAttribute("aria-pressed")).toBe("false");
  });

  it("revierte una eliminación con 403 y conserva el token", async () => {
    favorites = [item];
    remove = () => response(null, 403);
    open("/stash", tokenA);
    fireEvent.click(await buttonReady(removeLabel));
    expect(await screen.findByText(/No tienes permisos para cambiar/)).toBeTruthy();
    await buttonReady(removeLabel);
    expect(sessionStorage.getItem(sessionTokenKey)).toBe(tokenA);
  });

  it("delega un 401 a autenticación y limpia la selección", async () => {
    post = () => response(null, 401);
    open("/home", tokenA);
    fireEvent.click(await buttonReady(addLabel));
    await screen.findByRole("link", { name: "LOGIN" });
    expect(sessionStorage.getItem(sessionTokenKey)).toBeNull();
    await buttonReady(addLabel);
    expect(screen.getByRole("link", { name: "LOGIN" })).toBeTruthy();
  });

  it("limpia al cerrar sesión y descarta respuestas de la cuenta anterior", async () => {
    list = (bearer) => response(hal("favoritoDTOList", bearer.endsWith(tokenA) ? [item] : []));
    const pendingDelete = deferred();
    remove = () => pendingDelete.promise;
    open("/home", tokenA);
    fireEvent.click(await buttonReady(removeLabel));
    clickButton("Cerrar sesión");
    await buttonReady(addLabel);
    clickLink("LOGIN");
    signIn();
    expect(await screen.findByText("Cuenta B")).toBeTruthy();
    await buttonReady(addLabel);
    await act(async () => { pendingDelete.resolve(response(null, 500)); });
    expect(screen.queryByText(/No se pudo actualizar el favorito/)).toBeNull();
    expect(screen.getByRole("button", { name: addLabel }).getAttribute("aria-pressed")).toBe("false");
    expect(calls("GET").map(([, options]) => options.headers.Authorization)).toEqual([
      "Bearer " + tokenA, "Bearer " + tokenB,
    ]);
  });

  it("envía a login a visitantes, vuelve a la ficha y no muta favoritos", async () => {
    open("/product/producto-stash");
    fireEvent.click(await buttonReady(addLabel));
    expect(await screen.findByRole("button", { name: "ENTRAR" })).toBeTruthy();
    expect(calls("GET").length).toBe(0);
    expect(calls("POST").length).toBe(0);
    signIn();
    await buttonReady(addLabel);
    expect(screen.getByRole("heading", { name: "Producto Stash" })).toBeTruthy();
    expect(calls("POST").length).toBe(0);
  });

  it("mantiene separados Stash y carrito, con unidades persistidas", async () => {
    open("/home", tokenA);
    await buttonReady(addLabel);
    clickButton("AGREGAR");
    const [entry] = JSON.parse(localStorage.getItem("carrito"));
    expect(entry.quantity).toBe(1);
    expect(screen.getByRole("link", { name: "YOUR STASH" }).getAttribute("href")).toBe("/cart");
    expect(screen.getByRole("link", { name: "FAVORITOS" }).getAttribute("href")).toBe("/stash");
    clickLink("FAVORITOS");
    expect(await screen.findByText("Aún no tienes favoritos.")).toBeTruthy();
    clickLink("YOUR STASH");
    expect(await screen.findByText("Producto Stash")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("carrito"))[0].quantity).toBe(1);
  });
});
