import { request } from "./apiClient.js";
import { leerColeccionHal } from "./direcciones.js";

const ruta = "/api/v1/compra";

function pedir(path, { token, signal }, opciones) {
  return request(ruta + path, {
    token, signal, authenticated: true, accept: "application/hal+json", leerProblema: true, ...opciones,
  });
}

export async function listarMetodos(sesion) {
  return leerColeccionHal(await pedir("/metodos-envio", sesion), "envioList");
}

export function cotizarCompra(body, sesion) {
  return pedir("/cotizacion", sesion, { method: "POST", body });
}

export function confirmarCompra(body, sesion) {
  return pedir("", sesion, { method: "POST", body });
}
