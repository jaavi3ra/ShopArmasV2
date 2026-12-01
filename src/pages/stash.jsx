import React, { useEffect, useState } from "react";
import { FavoriteButton } from "../components/molecule/FavoriteButton";
import { ProductCard } from "../components/organism/CardProducto";
import { HomeTemplate } from "../components/template/HomeTemplate";
import { useFavorites } from "../favorites/FavoritesContext";
import { listarCatalogo } from "../services/catalogo";
import "../styles/pages/homePage.css";

export function Stash({ agregarAlCarrito }) {
  const { items, loading, error } = useFavorites();
  const [catalog, setCatalog] = useState(null);
  const [catalogError, setCatalogError] = useState("");
  const hasFavorites = items.size > 0;

  useEffect(() => {
    if (!hasFavorites || catalog || catalogError) return;
    const controller = new AbortController();
    listarCatalogo(controller.signal).then(
      (products) => {
        if (!controller.signal.aborted) {
          setCatalog(new Map(products.map((product) => [product.idProducto, product])));
        }
      },
      () => {
        if (!controller.signal.aborted) setCatalogError("No se pudo cargar el catálogo de favoritos.");
      },
    );
    return () => controller.abort();
  }, [hasFavorites, catalog, catalogError]);

  return (
    <HomeTemplate
      mostrarFiltros={false}
      stock={items.size}
      cargando={loading || (hasFavorites && !catalog && !catalogError)}
      error={error || (hasFavorites && catalogError)}
      textos={{
        etiqueta: "FAVORITOS",
        titulo: "Productos guardados",
        contador: items.size === 1 ? "favorito" : "favoritos",
        cargando: "Cargando favoritos…",
        vacio: "Aún no tienes favoritos.",
      }}
    >
      {[...items.keys()].map((idProducto) => {
        const product = catalog?.get(idProducto);
        return product ? (
          <ProductCard key={idProducto} product={product} onAgregarProducto={agregarAlCarrito} />
        ) : (
          <article key={idProducto} className="product-card">
            <div className="product-content">
              <p>Producto no disponible</p>
              <FavoriteButton idProducto={idProducto} name={`producto ${idProducto}`} inline />
            </div>
          </article>
        );
      })}
    </HomeTemplate>
  );
}
