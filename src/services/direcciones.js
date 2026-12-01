import { request } from "./apiClient.js";

const ruta = "/api/v1/direccion";
const hal = "application/hal+json";

export function leerColeccionHal(respuesta, relacion) {
  if (!respuesta?._links?.self) throw new Error("Respuesta HAL inválida.");
  if (respuesta._embedded == null) return [];

  const elementos = respuesta._embedded[relacion];
  if (!Array.isArray(elementos)) throw new Error("Colección HAL inválida.");
  return elementos;
}

function pedir(ruta, { token, signal } = {}, opciones = {}) {
  return request(ruta, { token, signal, authenticated: true, accept: hal, ...opciones });
}

function camposDeEscritura({ calle, numero, idComuna, departamento, codigoPostal, referencia }) {
  return { calle, numero, idComuna, departamento, codigoPostal, referencia };
}

export async function listarDirecciones(sesion) {
  return leerColeccionHal(await pedir(ruta, sesion), "direccionDTOList");
}

export function obtenerDireccion(id, sesion) {
  return pedir(`${ruta}/${id}`, sesion);
}

export function crearDireccion(datos, sesion) {
  return pedir(ruta, sesion, { method: "POST", body: camposDeEscritura(datos) });
}

export function editarDireccion(id, datos, sesion) {
  return pedir(`${ruta}/editar-direccion/${id}`, sesion, { method: "PUT", body: camposDeEscritura(datos) });
}

export function eliminarDireccion(id, sesion) {
  return pedir(`${ruta}/eliminar/${id}`, sesion, { method: "DELETE" });
}
