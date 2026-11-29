import { request } from "./apiClient.js";

const productos = "/api/v1/producto";
const imagenes = "/api/v1/imagen-producto";
const admin = (path, options) => request(path, {
  accept: "application/hal+json",
  authenticated: true,
  ...options,
});

async function listar(path, relacion, signal) {
  const respuesta = await admin(path, { signal });
  if (!respuesta || typeof respuesta !== "object") throw new Error("Respuesta HAL inválida.");
  const elementos = respuesta._embedded?.[relacion];
  if (elementos === undefined && respuesta._embedded == null) return [];
  if (!Array.isArray(elementos)) throw new Error("Colección HAL inválida.");
  return elementos;
}

export const listarProductos = (signal) => listar(productos, "productoDTOList", signal);
export const consultarProducto = (id, signal) => admin(productos + "/" + id, { signal });
export const crearProducto = (body) => admin(productos, { method: "POST", body });
export const editarProducto = (id, body) =>
  admin(productos + "/editar-producto/" + id, { method: "PUT", body });

export const cambiarPublicacion = (id, body) =>
  admin(productos + "/publicacion/" + id, { method: "PUT", body });

export async function consultarReferencias(signal) {
  const [categorias, subcategorias, estados] = await Promise.all([
    listar("/api/v1/categoria", "categoriaDTOList", signal),
    listar("/api/v1/subcategoria", "subcategoriaDTOList", signal),
    listar("/api/v1/estado-arma", "estadoArmaDTOList", signal),
  ]);
  return { categorias, subcategorias, estados };
}

export const listarImagenes = (id, signal) =>
  listar(imagenes + "/producto/" + id, "imagenProductoDTOList", signal);
export const crearImagen = (body) => admin(imagenes, { method: "POST", body });
export const editarImagen = (id, body) =>
  admin(imagenes + "/editar-imagen/" + id, { method: "PUT", body });
export function subirImagen({ archivo, idProducto, idImagen, imagenPrincipal }) {
  const body = new FormData();
  body.set("archivo", archivo);
  body.set("idProducto", String(idProducto));
  if (idImagen != null) body.set("idImagen", String(idImagen));
  body.set("imagenPrincipal", String(imagenPrincipal));
  return admin(imagenes + "/archivo", { method: "POST", body, leerProblema: true });
}

export const eliminarImagen = (id) =>
  admin(imagenes + "/eliminar/" + id, { method: "DELETE" });

export function mensajeAdmin(error) {
  if (error.codigo === "CARGA_IMAGEN" && error.detalle) return error.detalle;
  switch (error.status) {
    case 400: return "La API rechazó los datos. Revisa los campos y que el slug sea único.";
    case 401: return "La sesión expiró. Inicia sesión nuevamente.";
    case 403: return "Tu cuenta no tiene permiso para realizar esta operación.";
    case 404: return "El registro o una referencia ya no existe.";
    case 413: return "La imagen supera el tamaño permitido.";
    case 415: return "Selecciona una imagen WEBP válida.";
    case 502: return "El servicio de conversión no pudo generar un BMP válido.";
    case 503: return "La conversión o el almacenamiento de imágenes no están configurados.";
    case 504: return "La conversión excedió el tiempo permitido.";
    case 507: return "No se pudo escribir la imagen en el almacenamiento.";
    case 409: return "El producto fue modificado por otra operación. Actualiza la información antes de volver a guardar.";
    default: return "No se pudo completar la operación con la API.";
  }
}
