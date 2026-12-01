import { request } from "./apiClient.js";

const path = "/api/v1/favorito";
const hal = "application/hal+json";

export async function listarFavoritos(token) {
  const data = await request(path, { authenticated: true, token, accept: hal });
  if (!data?._links?.self) throw new Error("La respuesta de favoritos no tiene formato HAL.");
  if (data._embedded == null) return [];

  const items = data._embedded.favoritoDTOList;
  if (!Array.isArray(items) || items.some((item) => !Number.isInteger(item?.idProducto) || item.idProducto <= 0)) {
    throw new Error("La colección HAL de favoritos no es válida.");
  }
  return items;
}

export function agregarFavorito(idProducto, token) {
  return request(path, {
    method: "POST", authenticated: true, token, accept: hal, body: { idProducto },
  });
}

export function eliminarFavorito(idUsuario, idProducto, token) {
  return request(`${path}/usuario/${idUsuario}/producto/${idProducto}`, {
    method: "DELETE", authenticated: true, token,
  });
}
