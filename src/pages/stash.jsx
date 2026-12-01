import React, { useEffect, useState } from "react";
import { FavoriteButton } from "../components/molecule/FavoriteButton";
import { ProductCard } from "../components/organism/CardProducto";
import { HomeTemplate } from "../components/template/HomeTemplate";
import { useFavorites } from "../favorites/FavoritesContext";
import { listarCatalogo } from "../services/catalogo";

export function Stash({ agregarAlCarrito }) {
  const favorites = useFavorites();
  const [catalogo, setCatalogo] = useState(null);
  const [errorCatalogo, setErrorCatalogo] = useState(false);
  const cantidad = favorites?.items.size ?? 0;
  const consultarCatalogo = cantidad > 0 && !favorites.loading && !favorites.error;

  useEffect(() => {
    if (!consultarCatalogo) return;

    const controller = new AbortController();
    listarCatalogo(controller.signal).then(
      (productos) => {
        if (!controller.signal.aborted) {
          setCatalogo(new Map(productos.map((producto) => [producto.idProducto, producto])));
          setErrorCatalogo(false);
        }
      },
      () => { if (!controller.signal.aborted) setErrorCatalogo(true); },
    );

    return () => controller.abort();
  }, [consultarCatalogo]);

  return (
    <HomeTemplate
      mostrarFiltros={false}
      seccion="FAVORITOS"
      titulo="Stash"
      stock={cantidad}
      mensajeConteo={cantidad === 1 ? "1 favorito" : `${cantidad} favoritos`}
      mensajeVacio="Aún no tienes favoritos."
      mensajeCarga="Cargando favoritos…"
      mensajeError={favorites?.error || "No se pudo cargar el catálogo de favoritos."}
      cargando={favorites?.loading || (consultarCatalogo && !catalogo && !errorCatalogo)}
      error={Boolean(favorites?.error) || (consultarCatalogo && errorCatalogo)}
    >
      {consultarCatalogo && catalogo && [...favorites.items.keys()].map((idProducto) => {
        const product = catalogo.get(idProducto);
        return product ? (
          <ProductCard key={idProducto} product={product} onAgregarProducto={agregarAlCarrito} />
        ) : (
          <article key={idProducto} className="product-card">
            <FavoriteButton idProducto={idProducto} name={`producto ${idProducto}`} />
            <p>Producto no disponible</p>
          </article>
        );
      })}
    </HomeTemplate>
  );
}
