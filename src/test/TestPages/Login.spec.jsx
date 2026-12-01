import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../../App";
import { request, sessionTokenKey } from "../../services/apiClient";

const token = "jwt-de-prueba";
const email = "pruebas@example.com";
const password = "ClaveDePrueba123";
const profile = { idUsuario: 1, nombreUsuario: "Persona de prueba", correo: email, rol: "Usuario", saldo: 1200, puntosRp: 0 };

function response(body, status = 200) {
  return { ok: status < 400, status, json: async () => body };
}

function open(path = "/login") {
  return render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
}

function fill(placeholder, value) {
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
}

function login() {
  fill("usuario@email.com", email);
  fill("Tu contraseña", password);
  fireEvent.click(screen.getByRole("button", { name: "ENTRAR" }));
}

describe("Autenticación JWT", () => {
  let role;
  let fetchMock;

  beforeEach(() => {
    role = "Usuario";
    sessionStorage.removeItem(sessionTokenKey);
    fetchMock = spyOn(window, "fetch").and.callFake(async (url) => {
      if (url.endsWith("/login")) return response({ accessToken: token, tokenType: "Bearer", expiresIn: 3600 });
      if (url.endsWith("/usuario/me")) return response({ ...profile, rol: role });
      if (url.endsWith("/registro")) return response({ idUsuario: 1, _links: {} });
      return response({ _links: { self: {} } });
    });
  });

  afterEach(() => sessionStorage.removeItem(sessionTokenKey));

  it("inicia sesión, consulta el perfil con Bearer y guarda solo el token", async () => {
    open();
    login();

    expect(await screen.findByText(profile.nombreUsuario)).toBeTruthy();
    expect(await screen.findByText("No hay productos disponibles")).toBeTruthy();
    const [loginCall, profileCall] = fetchMock.calls.allArgs();
    const catalogCall = fetchMock.calls.allArgs().find(([url]) => url.endsWith("/catalogo"));
    expect(loginCall[0]).toMatch(/\/api\/v1\/login$/);
    expect(loginCall[1].headers.Authorization).toBeUndefined();
    expect(JSON.parse(loginCall[1].body)).toEqual({ correo: email, contrasena: password });
    expect(profileCall[1].headers.Authorization).toBe("Bearer " + token);
    expect(catalogCall[0]).toMatch(/\/api\/v1\/catalogo$/);
    expect(catalogCall[1].headers.Authorization).toBeUndefined();
    expect(sessionStorage.getItem(sessionTokenKey)).toBe(token);
    expect(localStorage.getItem(sessionTokenKey)).toBeNull();
  });

  it("muestra credenciales incorrectas y conserva al visitante en el formulario", async () => {
    fetchMock.and.resolveTo(response(null, 401));
    open();
    login();
    expect((await screen.findByRole("alert")).textContent).toMatch(/incorrectos/);
    expect(screen.getByRole("button", { name: "ENTRAR" })).toBeTruthy();
    expect(sessionStorage.getItem(sessionTokenKey)).toBeNull();
  });

  it("crea la cuenta sin enviar rol, almacenar contraseña ni registrar datos sensibles", async () => {
    const log = spyOn(console, "log");
    open();
    fireEvent.click(screen.getByRole("button", { name: "REGISTRO" }));
    fill("Carl Johnson", profile.nombreUsuario);
    fill("usuario@email.com", email);
    fill("Mínimo 8 caracteres", password);
    fill("Repite tu contraseña", password);
    fireEvent.click(screen.getByRole("button", { name: "CREAR CUENTA" }));

    expect(await screen.findByText(/Cuenta creada/)).toBeTruthy();
    const [url, options] = fetchMock.calls.mostRecent().args;
    expect(url).toMatch(/\/api\/v1\/registro$/);
    expect(options.headers.Accept).toBe("application/hal+json");
    expect(JSON.parse(options.body)).toEqual({
      nombreUsuario: profile.nombreUsuario, correo: email, contrasena: password,
    });
    expect(log).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(sessionTokenKey)).toBeNull();
  });

  it("valida el registro antes de enviar datos", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "REGISTRO" }));
    fireEvent.click(screen.getByRole("button", { name: "CREAR CUENTA" }));
    expect(screen.getByText(/nombre de hasta 80/)).toBeTruthy();
    expect(screen.getByText(/correo válido/)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("espera la restauración antes de abrir una ruta privada", async () => {
    sessionStorage.setItem(sessionTokenKey, token);
    open("/stash");
    expect(screen.getByRole("status").textContent).toMatch(/Restaurando/);
    expect(screen.queryByRole("heading", { name: "Productos guardados" })).toBeNull();
    expect(await screen.findByRole("heading", { name: "Productos guardados" })).toBeTruthy();
  });

  it("elimina el token rechazado durante la restauración y vuelve al login", async () => {
    sessionStorage.setItem(sessionTokenKey, token);
    fetchMock.and.resolveTo(response(null, 401));
    open("/stash");
    expect((await screen.findByRole("alert")).textContent).toMatch(/sesión expiró/);
    expect(sessionStorage.getItem(sessionTokenKey)).toBeNull();
    expect(screen.queryByRole("heading", { name: "Productos guardados" })).toBeNull();
  });

  it("cierra sesión desde la cabecera", async () => {
    sessionStorage.setItem(sessionTokenKey, token);
    open("/stash");
    fireEvent.click(await screen.findByRole("button", { name: "Cerrar sesión" }));
    expect(sessionStorage.getItem(sessionTokenKey)).toBeNull();
    expect(await screen.findByRole("link", { name: "LOGIN" })).toBeTruthy();
    expect(screen.queryByText(profile.nombreUsuario)).toBeNull();
  });

  it("invalida una sesión activa cuando una petición protegida recibe 401", async () => {
    sessionStorage.setItem(sessionTokenKey, token);
    open("/stash");
    await screen.findByRole("heading", { name: "Productos guardados" });
    fetchMock.and.resolveTo(response(null, 401));

    await act(async () => {
      await expectAsync(request("/api/v1/favorito", { authenticated: true }))
        .toBeRejectedWith(jasmine.objectContaining({ status: 401 }));
    });

    expect((await screen.findByRole("alert")).textContent).toMatch(/sesión expiró/);
    expect(sessionStorage.getItem(sessionTokenKey)).toBeNull();
  });

  it("conserva una sesión activa cuando una petición protegida recibe 403", async () => {
    sessionStorage.setItem(sessionTokenKey, token);
    open("/stash");
    await screen.findByRole("heading", { name: "Productos guardados" });
    fetchMock.and.resolveTo(response(null, 403));

    await expectAsync(request("/api/v1/favorito", { authenticated: true }))
      .toBeRejectedWith(jasmine.objectContaining({ status: 403 }));

    expect(sessionStorage.getItem(sessionTokenKey)).toBe(token);
    expect(screen.getByText(profile.nombreUsuario)).toBeTruthy();
  });

  it("redirige al login desde rutas privadas y vuelve al destino tras identificarse", async () => {
    open("/stash");
    expect(await screen.findByRole("button", { name: "ENTRAR" })).toBeTruthy();
    login();
    expect(await screen.findByRole("heading", { name: "Productos guardados" })).toBeTruthy();
  });

  it("deniega el panel al rol Usuario y mantiene la sesión", async () => {
    sessionStorage.setItem(sessionTokenKey, token);
    open("/admin");
    expect((await screen.findByRole("alert")).textContent).toMatch(/No tienes permisos/);
    expect(screen.queryByRole("heading", { name: "Administrador" })).toBeNull();
    expect(screen.queryByRole("link", { name: "ADMIN" })).toBeNull();
    expect(sessionStorage.getItem(sessionTokenKey)).toBe(token);
  });

  it("abre el panel para Administrador", async () => {
    role = "Administrador";
    sessionStorage.setItem(sessionTokenKey, token);
    open("/admin");
    expect(await screen.findByRole("heading", { name: "Administrador" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "ADMIN" })).toBeTruthy();
  });
});
