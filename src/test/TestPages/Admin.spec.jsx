import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../../App";
import { sessionTokenKey } from "../../services/apiClient";
import * as api from "../../services/adminProductos";

const token = "jwt-admin-de-prueba";
const producto = {
  revision: "100", idProducto: 8, nombreProducto: "Objeto de juego", slug: "objeto-de-juego",
  descripcion: "", precio: 10, stock: 1, puntosRp: 0, idSubcategoria: 2,
  idEstadoArma: 3, dano: 0, precisionArma: 0, alcance: 0, esDrop: false, activo: true,
};
const hal = (rel, items) => ({ _links: { self: { href: "/" } }, ...(items.length && { _embedded: { [rel]: items } }) });
const respuesta = (body, status = 200) => ({ ok: status < 400, status, json: jasmine.createSpy("json").and.resolveTo(body) });
const abrir = () => render(<MemoryRouter initialEntries={["/admin"]}><App /></MemoryRouter>);
const pulsar = (nombre) => fireEvent.click(screen.getByRole("button", { name: nombre }));
const cambiar = (nombre, value) => fireEvent.change(screen.getByLabelText(nombre), { target: { value } });

describe("Administración de productos", () => {
  let fetchMock;
  let items;
  let imagenes;
  let rol;
  let falloListado;
  let responderListado;
  let pendiente;
  let estados;
  beforeEach(() => {
    sessionStorage.setItem(sessionTokenKey, token);
    items = [producto];
    imagenes = [];
    rol = "Administrador";
    falloListado = false;
    pendiente = null;
    estados = [{ idEstadoArma: 3, nombreEstado: "Nuevo" }];
    fetchMock = spyOn(window, "fetch").and.callFake(async (url, opciones) => {
      const ruta = new URL(url).pathname.replace("/api/v1/", "");
      const metodo = opciones.method ?? "GET";
      if (ruta === "usuario/me") return respuesta({ idUsuario: 1, rol, nombreUsuario: "Cuenta de prueba", saldo: 0 });
      if (ruta === "favorito/usuario/1") return respuesta({});
      if (ruta === "catalogo") return respuesta(hal("productoDTOList", []));
      if (ruta === "producto" && metodo === "GET") {
        if (pendiente) await pendiente;
        if (falloListado) throw new Error("Red desconectada");
        return respuesta(hal("productoDTOList", items));
      }
      if (ruta === "producto/" + producto.idProducto) return respuesta(items[0]);
      if (ruta.startsWith("producto/publicacion/")) {
        const datos = JSON.parse(opciones.body);
        if (datos.revision !== items[0].revision) return respuesta({}, 409);
        items = [{ ...items[0], activo: datos.activo, revision: "102" }];
        return respuesta(undefined, 204);
      }
      if (ruta === "producto" || ruta.startsWith("producto/editar-producto/")) {
        const datos = JSON.parse(opciones.body);
        if (metodo === "PUT" && datos.revision !== items[0].revision) return respuesta({}, 409);
        items = [{ ...items[0], ...datos, revision: metodo === "PUT" ? "101" : "100" }];
        return respuesta(items[0]);
      }
      if (ruta === "categoria") return respuesta(hal("categoriaDTOList", [{ idCategoria: 1, nombreCategoria: "Accesorios" }]));
      if (ruta === "subcategoria") return respuesta(hal("subcategoriaDTOList", [{ idSubcategoria: 2, idCategoria: 1, nombreSubcategoria: "Objetos" }]));
      if (ruta === "estado-arma") return respuesta(hal("estadoArmaDTOList", estados));
      if (ruta.startsWith("imagen-producto/producto")) return respuesta(hal("imagenProductoDTOList", imagenes));
      if (ruta.startsWith("imagen-producto/eliminar")) return respuesta(undefined, 204);
      if (ruta.startsWith("imagen-producto")) {
        imagenes = [{ idImagen: 5, ...JSON.parse(opciones.body) }];
        return respuesta(imagenes[0]);
      }
      throw new Error("Petición inesperada " + ruta);
    });
  });
  afterEach(() => sessionStorage.clear());

  it("lee colecciones HAL y recursos, y procesa DELETE 204", async () => {
    expect(await api.listarProductos()).toEqual([producto]);
    expect(fetchMock.calls.mostRecent().args[1].headers.Authorization).toBe("Bearer " + token);
    expect(await api.consultarProducto(8)).toEqual(producto);
    expect((await api.consultarReferencias()).subcategorias[0].idSubcategoria).toBe(2);
    estados = [];
    expect((await api.consultarReferencias()).estados).toEqual([]);
    const sinContenido = respuesta(undefined, 204);
    fetchMock.and.resolveTo(sinContenido);
    expect(await api.eliminarImagen(5)).toBeUndefined();
    expect(sinContenido.json).not.toHaveBeenCalled();
  });

  it("propaga el HTTP 403 sin eliminar el token", async () => {
    fetchMock.and.resolveTo(respuesta({}, 403));
    await expectAsync(api.listarProductos()).toBeRejectedWith(jasmine.objectContaining({ status: 403 }));
    expect(sessionStorage.getItem(sessionTokenKey)).toBe(token);
  });

  it("muestra el estado de carga mientras espera el listado", async () => {
    pendiente = new Promise((resolve) => { responderListado = resolve; });
    abrir();
    expect(await screen.findByText("Cargando productos…")).toBeTruthy();
    responderListado();
    expect(await screen.findByText(producto.nombreProducto)).toBeTruthy();
  });

  it("muestra listado vacío, error de red y reintento", async () => {
    falloListado = true;
    items = [];
    abrir();
    expect(await screen.findByText("No se pudo completar la operación con la API.")).toBeTruthy();
    falloListado = false;
    pulsar("Reintentar listado");
    expect(await screen.findByText("No hay productos registrados.")).toBeTruthy();
  });

  it("crea con IDs, edita manteniendo sus referencias y desactiva previa confirmación", async () => {
    const confirmar = spyOn(window, "confirm").and.returnValues(false, true);
    abrir();
    const tarjeta = await screen.findByRole("article");
    expect(within(tarjeta).getByText("Objeto de juego")).toBeTruthy();
    pulsar("Agregar producto");
    const crear = await screen.findByRole("button", { name: "Crear producto" });
    expect(crear.form.checkValidity()).toBeFalse();
    cambiar("Nombre", "Objeto simulado");
    cambiar("Slug", "objeto-simulado");
    cambiar("Precio", "15.75");
    cambiar("Subcategoría", "2");
    cambiar("Estado del arma", "3");
    pulsar("Crear producto");
    await screen.findByText(/Producto creado/);
    expect(items[0]).toEqual(jasmine.objectContaining({ idSubcategoria: 2, idEstadoArma: 3, precio: 15.75 }));

    cambiar("Nombre", "Objeto editado");
    pulsar("Guardar cambios");
    await screen.findByText("Producto actualizado.");
    await screen.findByText("Objeto editado");
    expect(items[0].idSubcategoria).toBe(2);
    pulsar("Desactivar");
    expect(items[0].activo).toBeTrue();
    pulsar("Desactivar");
    await screen.findByText("Producto desactivado.");
    await waitFor(() => expect(screen.getByRole("button", { name: "Activar" })).toBeTruthy());
    expect(confirmar).toHaveBeenCalledTimes(2);
  });

  it("muestra el 409 de un formulario antiguo sin anunciar guardado", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Editar" }));
    await screen.findByText("Sin imágenes registradas.");
    cambiar("Nombre", "Cambio local obsoleto");
    items = [{ ...items[0], revision: "200", nombreProducto: "Cambio concurrente", activo: false }];
    pulsar("Guardar cambios");
    await screen.findByText(/El producto fue modificado/);
    expect(screen.queryByText("Producto actualizado.")).toBeNull();
    expect(items[0].activo).toBeFalse();
    expect(items[0].nombreProducto).toBe("Cambio concurrente");
  });

  it("rechaza publicar sobre otra edición y permite publicar tras actualizar el listado", async () => {
    spyOn(window, "confirm").and.returnValue(true);
    abrir();
    await screen.findByText("Objeto de juego");
    items = [{ ...items[0], revision: "200", nombreProducto: "Cambio concurrente" }];
    pulsar("Desactivar");
    await screen.findByText(/El producto fue modificado/);
    await screen.findByText("Cambio concurrente");
    expect(screen.queryByText("Producto desactivado.")).toBeNull();
    expect(items[0].activo).toBeTrue();
    await waitFor(() => expect(screen.getByRole("button", { name: "Desactivar" }).disabled).toBeFalse());
    pulsar("Desactivar");
    await screen.findByText("Producto desactivado.");
    expect(items[0].nombreProducto).toBe("Cambio concurrente");
    const solicitudes = fetchMock.calls.allArgs().filter(([url]) => url.endsWith("/publicacion/8"));
    expect(JSON.parse(solicitudes[1][1].body)).toEqual({ activo: false, revision: "200" });
  });

  it("agrega, edita y elimina metadatos de imagen", async () => {
    spyOn(window, "confirm").and.returnValue(true);
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Editar" }));
    await screen.findByText("Sin imágenes registradas.");
    pulsar("Agregar imagen");
    cambiar("Referencia de imagen", "javascript:alert(1)");
    pulsar("Guardar imagen");
    await screen.findByText(/Ingresa una URL/);
    cambiar("Referencia de imagen", "/imagenes/prueba.webp");
    pulsar("Guardar imagen");
    await screen.findByText("/imagenes/prueba.webp");
    pulsar("Editar imagen");
    cambiar("Referencia de imagen", "/imagenes/cambio.webp");
    pulsar("Guardar imagen");
    await screen.findByText("/imagenes/cambio.webp");
    pulsar("Eliminar imagen");
    await screen.findByText("Imagen eliminada.");
  });

  it("previsualiza WEBP, envía multipart y usa la URL BMP devuelta", async () => {
    const archivo = new File(["webp"], "imagen.webp", { type: "image/webp" });
    const ruta = "/api/v1/imagen-producto/archivo/2575abb3-400f-428b-ab95-cfef2f339c0f.bmp";
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Editar" }));
    await screen.findByText("Sin imágenes registradas.");
    pulsar("Agregar imagen");
    fireEvent.change(screen.getByLabelText("Archivo WEBP"), { target: { files: [archivo] } });
    expect((await screen.findByAltText("Vista previa WEBP")).getAttribute("src")).toMatch(/^blob:/);
    fetchMock.and.resolveTo(respuesta({}, 504));
    pulsar("Guardar imagen");
    await screen.findByText("La conversión excedió el tiempo permitido.");
    expect(screen.getByAltText("Vista previa WEBP")).toBeTruthy();
    let completar;
    fetchMock.and.returnValues(new Promise((resolve) => { completar = resolve; }),
      Promise.resolve(respuesta(hal("productoDTOList", items))));
    pulsar("Guardar imagen");
    await screen.findByText("Subiendo y convirtiendo a BMP…");
    const [url, solicitud] = fetchMock.calls.mostRecent().args;
    expect(url).toMatch(/\/imagen-producto\/archivo$/);
    expect(solicitud.method).toBe("POST");
    expect(solicitud.headers["Content-Type"]).toBeUndefined();
    expect(solicitud.body.get("archivo")).toBe(archivo);
    expect(solicitud.body.get("idProducto")).toBe("8");
    completar(respuesta({ idImagen: 5, urlImagen: ruta, imagenPrincipal: false }));
    await screen.findByText("Imagen guardada.");
    expect(screen.getByAltText("Imagen BMP del producto").src).toBe("http://localhost:8080" + ruta);
  });

  it("bloquea el formulario si faltan referencias", async () => {
    estados = [];
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Agregar producto" }));
    await screen.findByText(/Se requiere al menos/);
    expect(screen.getByRole("button", { name: "Crear producto" }).disabled).toBeTrue();
  });

  it("deniega el acceso a Usuario", async () => {
    rol = "Usuario";
    abrir();
    await screen.findByText(/No tienes permisos/);
    expect(fetchMock.calls.allArgs().some(([url]) => url.endsWith("/producto"))).toBeFalse();
  });

  it("redirige a login al recibir 401 con un token inválido", async () => {
    fetchMock.and.resolveTo(respuesta({}, 401));
    abrir();
    await screen.findByText(/La sesión expiró/);
    expect(sessionStorage.getItem(sessionTokenKey)).toBeNull();
  });

  it("redirige a login sin sesión", async () => {
    sessionStorage.clear();
    abrir();
    await screen.findByRole("button", { name: "ENTRAR" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
