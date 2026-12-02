import { request } from "./apiClient.js";
import { leerColeccionHal } from "./direcciones.js";

const ruta = "/api/v1/ventas";

function pedirVenta(path, { token, signal } = {}) {
  return request(ruta + path, {
    token,
    signal,
    authenticated: true,
    accept: "application/hal+json",
  });
}

export async function obtenerMisVentas(sesion) {
  return leerColeccionHal(await pedirVenta("/mis-compras", sesion), "ventas");
}

export function obtenerDetalleVenta(idVenta, sesion) {
  return pedirVenta(`/${encodeURIComponent(idVenta)}`, sesion);
}
