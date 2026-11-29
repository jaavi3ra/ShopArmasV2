import { request } from "./apiClient.js";
import { leerColeccionHal } from "./direcciones.js";

export async function listarComunas({ token, signal } = {}) {
  const respuesta = await request("/api/v1/comuna", {
    token, signal, authenticated: true, accept: "application/hal+json",
  });
  return leerColeccionHal(respuesta, "comunaDTOList");
}
