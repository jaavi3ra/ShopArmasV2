import { referenciaImagenValida } from "./imagenProducto.js";
import { resolverUrlImagen } from "../services/apiClient.js";
import imagenReserva from "../assets/Pistol-GTASA.webp";

export function adaptarProducto(dto) {
  if (!Number.isInteger(dto?.idProducto) || typeof dto.slug !== "string" || !dto.slug) {
    throw new Error("El catálogo devolvió un producto inválido.");
  }

  const imagenes = Array.isArray(dto.imagenes) ? dto.imagenes.filter(referenciaImagenValida).map(resolverUrlImagen) : [];

  return {
    id: dto.slug,
    idProducto: dto.idProducto,
    slug: dto.slug,
    name: dto.nombreProducto,
    description: dto.descripcion ?? "",
    price: dto.precio,
    rp: dto.puntosRp,
    stock: dto.stock,
    idSubcategoria: dto.idSubcategoria,
    category: "",
    image: imagenes[0] ?? imagenReserva,
    images: imagenes,
    badge: "",
    stats: {
      damage: dto.dano,
      accuracy: dto.precisionArma,
      range: dto.alcance,
    },
  };
}
