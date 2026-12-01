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
    await screen.findByRole("heading", { name: "Imágenes del producto" });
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

  it("convierte un PNG a WebP y permite reemplazar y eliminar la imagen", async () => {
    spyOn(window, "confirm").and.returnValue(true);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 2;
    const png = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    const archivo = new File([png], "imagen.png", { type: png.type });
    const primera = "https://imgbb.example.test/primera.webp";
    const segunda = "https://imgbb.example.test/segunda.webp";
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Editar" }));
    await screen.findByRole("heading", { name: "Imágenes del producto" });
    expect(screen.getByRole("button", { name: "Guardar imagen" }).disabled).toBeTrue();

    async function subir(urlImagen) {
      fireEvent.change(screen.getByLabelText("Archivo de imagen"), { target: { files: [archivo] } });
      fetchMock.and.returnValues(
        Promise.resolve(respuesta({ idImagen: 5, urlImagen })),
        Promise.resolve(respuesta(hal("productoDTOList", items))),
      );
      pulsar("Guardar imagen");
      await screen.findByText(urlImagen);
      const solicitudes = fetchMock.calls.allArgs();
      return solicitudes.filter(([url]) => url.endsWith("/imagen-producto/archivo")).at(-1)[1].body;
    }

    const alta = await subir(primera);
    expect(alta.get("archivo").name).toBe("imagen.webp");
    expect(alta.get("archivo").type).toBe("image/webp");
    expect(alta.has("idImagen")).toBeFalse();
    pulsar("Editar imagen");
    const reemplazo = await subir(segunda);
    expect(reemplazo.get("idImagen")).toBe("5");
    fetchMock.and.returnValues(Promise.resolve(respuesta(undefined, 204)));
    pulsar("Eliminar imagen");
    await screen.findByText("Imagen eliminada.");
  });

  it("previsualiza WEBP, envía multipart y muestra la URL de ImgBB", async () => {
    const archivo = new File(["webp"], "imagen.webp", { type: "image/webp" });
    const ruta = "https://imgbb.example.test/prueba/imagen.webp";
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Editar" }));
    await screen.findByRole("heading", { name: "Imágenes del producto" });
    fireEvent.change(screen.getByLabelText("Archivo de imagen"), { target: { files: [archivo] } });
    expect((await screen.findByAltText("Vista previa de imagen")).getAttribute("src")).toMatch(/^blob:/);
    fetchMock.and.resolveTo(respuesta({}, 504));
    pulsar("Guardar imagen");
    await screen.findByText("La subida de la imagen excedió el tiempo permitido.");
    expect(screen.getByAltText("Vista previa de imagen")).toBeTruthy();
    let completar;
    fetchMock.and.returnValues(new Promise((resolve) => { completar = resolve; }),
      Promise.resolve(respuesta(hal("productoDTOList", items))));
    pulsar("Guardar imagen");
    await screen.findByText("Procesando imagen…");
    const [url, solicitud] = fetchMock.calls.mostRecent().args;
    expect(url).toMatch(/\/imagen-producto\/archivo$/);
    expect(solicitud.method).toBe("POST");
    expect(solicitud.headers["Content-Type"]).toBeUndefined();
    expect(solicitud.body.get("archivo")).toBe(archivo);
    expect(solicitud.body.get("idProducto")).toBe("8");
    expect(solicitud.body.get("imagenPrincipal")).toBe("false");
    expect(solicitud.body.has("idImagen")).toBeFalse();
    expect(solicitud.headers.Authorization).toBe("Bearer " + token);
    expect(solicitud.headers["Content-Type"]).toBeUndefined();
    completar(respuesta({ idImagen: 5, urlImagen: ruta, imagenPrincipal: false }));
    await screen.findByText("Imagen guardada.");
    expect(screen.getByAltText("Imagen del producto").src).toBe(ruta);
  });

  it("conserva la vista previa local cuando ImgBB rechaza el reemplazo", async () => {
    const ruta = "/api/v1/imagen-producto/archivo/2575abb3-400f-428b-ab95-cfef2f339c0f.bmp";
    imagenes = [{ idImagen: 5, urlImagen: ruta, imagenPrincipal: true }];
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Editar" }));
    expect((await screen.findByAltText("Imagen del producto")).src).toBe("http://localhost:8080" + ruta);
    const fila = screen.getByText(ruta, { exact: false }).closest("li");
    fireEvent.click(within(fila).getByRole("button", { name: "Editar imagen" }));
    const archivo = new File(["webp"], "reemplazo.webp", { type: "image/webp" });
    fireEvent.change(screen.getByLabelText("Archivo de imagen"), { target: { files: [archivo] } });
    fetchMock.and.resolveTo({
      ...respuesta({ codigo: "CARGA_IMAGEN", detail: "ImgBB no devolvió una imagen válida" }, 502),
      headers: new Headers({ "Content-Type": "application/problem+json" }),
    });
    pulsar("Guardar imagen");
    await screen.findByText("ImgBB no devolvió una imagen válida");
    expect(fetchMock.calls.mostRecent().args[1].body.get("idImagen")).toBe("5");
    expect(screen.getByAltText("Imagen del producto").src).toBe("http://localhost:8080" + ruta);
  });

  it("recupera la imagen persistida y edita el producto sin volver a subirla", async () => {
    const ruta = "https://imgbb.example.test/prueba/persistida.webp";
    imagenes = [{ idImagen: 5, urlImagen: ruta, imagenPrincipal: true }];
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Editar" }));
    expect((await screen.findByAltText("Imagen del producto")).src).toBe(ruta);

    fetchMock.calls.reset();
    cambiar("Nombre", "Producto editado");
    pulsar("Guardar cambios");
    await screen.findByText("Producto actualizado.");
    fireEvent.click(await screen.findByRole("button", { name: "Editar" }));
    expect((await screen.findByAltText("Imagen del producto")).src).toBe(ruta);
    expect(fetchMock.calls.allArgs().some(([url, solicitud]) =>
      url.includes("/imagen-producto") && solicitud.method && solicitud.method !== "GET"
    )).toBeFalse();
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
