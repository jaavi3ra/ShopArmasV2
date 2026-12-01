import { adaptarProducto } from "../data/adaptarProducto.js";
import { getHal } from "./apiClient.js";

const rutaCatalogo = "/api/v1/catalogo";

export async function listarCatalogo(signal) {
  const respuesta = await getHal(rutaCatalogo, signal);
  if (!respuesta?._links?.self) {
    throw new Error("La respuesta del catálogo no tiene el formato HAL esperado.");
  }

  if (respuesta._embedded == null) return [];

  const productos = respuesta._embedded.productoDTOList;
  if (!Array.isArray(productos)) {
    throw new Error("La colección HAL del catálogo no es válida.");
  }

  return productos.map(adaptarProducto);
}

export async function listarFiltrosCatalogo(signal) {
  const [categorias, subcategorias] = await Promise.all([
    getHal("/api/v1/categoria", signal),
    getHal("/api/v1/subcategoria", signal),
  ]);

  const listaCategorias = categorias?._embedded?.categoriaDTOList;
  const listaSubcategorias = subcategorias?._embedded?.subcategoriaDTOList;
  if (!categorias?._links?.self || !subcategorias?._links?.self ||
      (categorias._embedded != null && !Array.isArray(listaCategorias)) ||
      (subcategorias._embedded != null && !Array.isArray(listaSubcategorias))) {
    throw new Error("Las categorías del catálogo no tienen el formato HAL esperado.");
  }

  return {
    categorias: (listaCategorias ?? [])
      .slice()
      .sort((a, b) => a.idCategoria - b.idCategoria)
      .map(({ idCategoria, nombreCategoria }) => ({ value: idCategoria, text: nombreCategoria })),
    categoriaPorSubcategoria: new Map((listaSubcategorias ?? [])
      .map(({ idSubcategoria, idCategoria }) => [idSubcategoria, idCategoria])),
  };
}

export async function obtenerDetallePorSlug(slug, signal) {
  const catalogo = await listarCatalogo(signal);
  const producto = catalogo.find((item) => item.slug === slug);
  if (!producto) return { producto: null, relacionados: [] };

  const detalle = await getHal(`${rutaCatalogo}/${producto.idProducto}`, signal);
  return {
    producto: adaptarProducto(detalle),
    relacionados: catalogo.filter((item) => item.idProducto !== producto.idProducto).slice(0, 3),
  };
}
