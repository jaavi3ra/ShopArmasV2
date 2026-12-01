import React, { StrictMode } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Link, MemoryRouter } from "react-router-dom";
import App from "../../App";
import { sessionTokenKey } from "../../services/apiClient";
import { listarComunas } from "../../services/comunas";
import {
  crearDireccion, editarDireccion, eliminarDireccion, listarDirecciones, obtenerDireccion,
} from "../../services/direcciones";

const ruta = "/api/v1/direccion";
const tokenA = "jwt-direccion-a";
const tokenB = "jwt-direccion-b";
const comuna = { idComuna: 3, nombreComuna: "Referencia de prueba", idRegion: 2 };
const direccion = {
  idDireccion: 18, idUsuario: 1, idComuna: 3, calle: "Los Álamos",
  numero: "12B", departamento: "4B", codigoPostal: "12345", referencia: "Portón",
};
const itemB = { ...direccion, idDireccion: 19, idUsuario: 2, calle: "Los Olivos" };
const coleccion = (rel, items) => ({
  _links: { self: { href: "/" } },
  ...(items.length && { _embedded: { [rel]: items } }),
});
const respuesta = (data, status = 200) => ({
  ok: status < 400, status, json: jasmine.createSpy("json").and.resolveTo(data),
});

function abrir(path = "/direcciones", token = tokenA, estricto = false, accesoDirecto = false) {
  if (token) sessionStorage.setItem(sessionTokenKey, token);
  const app = <MemoryRouter initialEntries={[path]}><App />{accesoDirecto && <Link to="/direcciones">Abrir ruta de direcciones</Link>}</MemoryRouter>;
  return render(estricto ? <StrictMode>{app}</StrictMode> : app);
}

function campo(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function pulsar(name) {
  fireEvent.click(screen.getByRole("button", { name }));
}

async function botonDisponible(name) {
  return waitFor(() => {
    const button = screen.getByRole("button", { name });
    if (button.disabled) throw new Error("Acción aún deshabilitada.");
    return button;
  });
}

function iniciarComoB() {
  fireEvent.change(screen.getByPlaceholderText("usuario@email.com"), { target: { value: "b@example.test" } });
  fireEvent.change(screen.getByPlaceholderText("Tu contraseña"), { target: { value: "prueba-local" } });
  pulsar("ENTRAR");
}

function diferida() {
  let resolver;
  const promesa = new Promise((resolve) => { resolver = resolve; });
  return { promesa, resolver };
}

describe("Servicios de direcciones", () => {
  let fetchMock;
  beforeEach(() => { fetchMock = spyOn(window, "fetch"); });

  it("normaliza colecciones HAL vacías y con elementos en ambos servicios", async () => {
    fetchMock.and.returnValues(
      Promise.resolve(respuesta(coleccion("direccionDTOList", []))),
      Promise.resolve(respuesta(coleccion("direccionDTOList", [direccion, itemB]))),
      Promise.resolve(respuesta(coleccion("comunaDTOList", []))),
      Promise.resolve(respuesta(coleccion("comunaDTOList", [comuna]))),
    );
    expect(await listarDirecciones({ token: tokenA })).toEqual([]);
    expect(await listarDirecciones({ token: tokenA })).toEqual([direccion, itemB]);
    expect(await listarComunas({ token: tokenA })).toEqual([]);
    expect(await listarComunas({ token: tokenA })).toEqual([comuna]);
    expect(fetchMock.calls.allArgs().every(([, opt]) => opt.headers.Authorization === "Bearer " + tokenA)).toBeTrue();
  });

  it("usa las rutas de CRUD, envía solo campos de escritura y acepta 204 sin cuerpo", async () => {
    const sinCuerpo = respuesta(undefined, 204);
    fetchMock.and.returnValues(...Array.from({ length: 3 }, () => Promise.resolve(respuesta(direccion))), Promise.resolve(sinCuerpo));
    const sesion = { token: tokenA };
    await obtenerDireccion(18, sesion);
    await crearDireccion(direccion, sesion);
    await editarDireccion(18, { calle: "Nueva", numero: "12B", departamento: null, idUsuario: 1 }, sesion);
    await eliminarDireccion(18, sesion);

    const [consulta, alta, edicion, baja] = fetchMock.calls.allArgs();
    expect(consulta[0].endsWith(ruta + "/18")).toBeTrue();
    expect(alta[1].method).toBe("POST");
    expect(JSON.parse(alta[1].body)).toEqual({
      idComuna: 3, calle: "Los Álamos", numero: "12B", departamento: "4B",
      codigoPostal: "12345", referencia: "Portón",
    });
    expect(edicion[0].endsWith(ruta + "/editar-direccion/18")).toBeTrue();
    expect(edicion[1].method).toBe("PUT");
    expect(JSON.parse(edicion[1].body)).toEqual({ calle: "Nueva", numero: "12B", departamento: null });
    expect(baja[0].endsWith(ruta + "/eliminar/18")).toBeTrue();
    expect(baja[1].method).toBe("DELETE");
    expect(sinCuerpo.json).not.toHaveBeenCalled();
  });

  for (const status of [400, 401, 403, 404]) {
    it(`expone el estado HTTP ${status} al consumidor`, async () => {
      fetchMock.and.resolveTo(respuesta(undefined, status));
      await expectAsync(listarDirecciones({ token: tokenA }))
        .toBeRejectedWith(jasmine.objectContaining({ status }));
    });
  }
});

describe("Mis direcciones", () => {
  let fetchMock;
  let direcciones;
  let comunas;
  let guardar;
  let eliminar;

  beforeEach(() => {
    sessionStorage.removeItem(sessionTokenKey);
    direcciones = (bearer) => respuesta(coleccion("direccionDTOList", bearer.endsWith(tokenB) ? [itemB] : [direccion]));
    comunas = () => respuesta(coleccion("comunaDTOList", [comuna]));
    guardar = (_body, isPost) => respuesta({ ...direccion, ..._body, idDireccion: isPost ? 21 : 18 });
    eliminar = () => respuesta(undefined, 204);
    fetchMock = spyOn(window, "fetch").and.callFake(async (url, options) => {
      const bearer = options.headers.Authorization;
      if (url.endsWith("/usuario/me")) {
        const b = bearer.endsWith(tokenB);
        return respuesta({ idUsuario: b ? 2 : 1, nombreUsuario: b ? "Cuenta B" : "Cuenta A", rol: "Usuario", saldo: 0 });
      }
      if (url.endsWith("/login")) return respuesta({ accessToken: tokenB, tokenType: "Bearer" });
      if (url.endsWith("/comuna")) return comunas();
      if (url.includes(ruta) && options.method === "DELETE") return eliminar();
      if (url.includes(ruta) && ["POST", "PUT"].includes(options.method)) {
        return guardar(JSON.parse(options.body), options.method === "POST");
      }
      if (url.endsWith(ruta)) return direcciones(bearer);
      return respuesta(coleccion("productoDTOList", []));
    });
  });

  afterEach(() => sessionStorage.removeItem(sessionTokenKey));

  it("muestra carga y listado con los datos del titular y una sola consulta en StrictMode", async () => {
    const pendiente = diferida();
    direcciones = () => pendiente.promesa;
    abrir("/direcciones", tokenA, true);
    expect(await screen.findByText("Cargando direcciones…")).toBeTruthy();
    await act(async () => pendiente.resolver(respuesta(coleccion("direccionDTOList", [direccion]))));
    expect(await screen.findByRole("heading", { name: "Los Álamos 12B" })).toBeTruthy();
    expect(await screen.findByText(comuna.nombreComuna)).toBeTruthy();
    expect(screen.getByText("Departamento 4B")).toBeTruthy();
    expect(screen.getByText("Código postal 12345")).toBeTruthy();
    expect(screen.getByText("Portón")).toBeTruthy();
    expect(fetchMock.calls.allArgs().filter(([url]) => url.endsWith(ruta)).length).toBe(1);
  });

  it("abre el formulario, valida campos y crea desde el estado vacío", async () => {
    direcciones = () => respuesta(coleccion("direccionDTOList", []));
    abrir();
    expect(await screen.findByText("Aún no tienes direcciones.")).toBeTruthy();
    fireEvent.click(await botonDisponible("Agregar dirección"));
    pulsar("Guardar dirección");
    expect(screen.getByText("Calle es obligatorio.")).toBeTruthy();
    expect(screen.getByText("Número es obligatorio.")).toBeTruthy();
    expect(screen.getByText("Selecciona una comuna válida.")).toBeTruthy();
    campo("Calle", "Nueva calle");
    campo("Número", "15A");
    campo("Comuna", "3");
    pulsar("Guardar dirección");
    expect(await screen.findByRole("heading", { name: "Nueva calle 15A" })).toBeTruthy();
    const [, opt] = fetchMock.calls.allArgs().find(([, options]) => options.method === "POST");
    expect(JSON.parse(opt.body)).toEqual({ calle: "Nueva calle", numero: "15A", idComuna: 3 });
  });

  it("con catálogo vacío permite editar, limpiar un opcional y conservar la comuna no disponible", async () => {
    comunas = () => respuesta(coleccion("comunaDTOList", []));
    abrir();
    expect(await screen.findByText(/catálogo de comunas todavía no está configurado/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Agregar dirección" }).disabled).toBeTrue();
    expect(screen.getByText("Comuna no disponible")).toBeTruthy();
    pulsar("Editar");
    expect(screen.getByLabelText("Comuna").disabled).toBeTrue();
    campo("Calle", "Calle actualizada");
    campo("Departamento", "");
    pulsar("Guardar dirección");
    expect(await screen.findByRole("heading", { name: "Calle actualizada 12B" })).toBeTruthy();
    expect(screen.queryByText("Departamento 4B")).toBeNull();
    expect(screen.getByText("Código postal 12345")).toBeTruthy();
    const [, opt] = fetchMock.calls.allArgs().find(([, options]) => options.method === "PUT");
    expect(JSON.parse(opt.body)).toEqual({ calle: "Calle actualizada", numero: "12B", departamento: null });
  });

  it("solicita confirmación, conserva el registro si falla y lo elimina tras 204", async () => {
    eliminar = () => Promise.reject(new Error("sin red"));
    abrir();
    await screen.findByRole("heading", { name: "Los Álamos 12B" });
    pulsar("Eliminar");
    expect(screen.getByText("¿Eliminar esta dirección?")).toBeTruthy();
    expect(fetchMock.calls.allArgs().some(([, opt]) => opt.method === "DELETE")).toBeFalse();
    pulsar("Confirmar eliminación");
    expect(await screen.findByText(/No se pudo actualizar la dirección/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Los Álamos 12B" })).toBeTruthy();
    eliminar = () => respuesta(undefined, 204);
    pulsar("Confirmar eliminación");
    expect(await screen.findByText("Aún no tienes direcciones.")).toBeTruthy();
  });

  it("ofrece reintento tras fallo de carga sin bloquear comunas", async () => {
    direcciones = () => Promise.reject(new Error("sin red"));
    abrir();
    expect(await screen.findByText(/No se pudo cargar las direcciones/)).toBeTruthy();
    direcciones = () => respuesta(coleccion("direccionDTOList", [direccion]));
    pulsar("Reintentar direcciones");
    expect(await screen.findByRole("heading", { name: "Los Álamos 12B" })).toBeTruthy();
  });

  it("redirige a login sin consultar direcciones para visitantes", async () => {
    abrir("/direcciones", null);
    expect(await screen.findByRole("button", { name: "ENTRAR" })).toBeTruthy();
    expect(fetchMock.calls.allArgs().some(([url]) => url.endsWith(ruta))).toBeFalse();
  });

  it("descarta una respuesta tardía de A después de logout y login de B", async () => {
    const pendiente = diferida();
    direcciones = (auth) => auth.endsWith(tokenA) ? pendiente.promesa : respuesta(coleccion("direccionDTOList", [itemB]));
    abrir("/direcciones", tokenA, false, true);
    await screen.findByText("Cargando direcciones…");
    pulsar("Cerrar sesión");
    fireEvent.click(await screen.findByRole("link", { name: "LOGIN" }));
    iniciarComoB();
    expect(await screen.findByText("Cuenta B")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Mis direcciones" })).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "Abrir ruta de direcciones" }));
    expect(await screen.findByRole("heading", { name: "Los Olivos 12B" })).toBeTruthy();
    await act(async () => pendiente.resolver(respuesta(coleccion("direccionDTOList", [direccion]))));
    expect(screen.queryByRole("heading", { name: "Los Álamos 12B" })).toBeNull();
  });

  it("mantiene el panel administrativo bloqueado para un usuario normal", async () => {
    abrir("/admin");
    expect(await screen.findByText(/No tienes permisos para acceder/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: "ADMIN" })).toBeNull();
  });
});
